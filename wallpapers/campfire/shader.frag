// Rendered night camp (tools/scenes/campfire.py) with live flames, sparks and flickering light.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: embers, b: lake

const vec2 FIRE = vec2(0.4949, 0.8715); // foot of the flames in the picture
const float FIRE_NEAR = 0.857;

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// one sheet of flame; q.x is centred, q.y runs from the embers upwards
float flame(vec2 q, float seed) {
    if (q.y < -0.15 || q.y > 1.5 || abs(q.x) > 1.0)
        return 0.0;
    float rise = time * 1.9;
    vec2 warp = vec2(fbm(q * vec2(2.6, 1.7) + vec2(seed, -rise)), fbm(q * 2.3 + vec2(seed + 9.0, -rise * 0.8))) - 0.47;
    vec2 w = q + warp * vec2(0.62, 0.45) * smoothstep(-0.1, 0.5, q.y);
    float width = 0.62 * pow(clamp(1.0 - w.y * 0.82, 0.0, 1.0), 1.25) * smoothstep(-0.18, 0.12, w.y);
    float tongues = fbm(w * vec2(5.5, 2.4) + vec2(seed, -time * 3.1));
    // Above the tip the flame has no width. smoothstep() over an empty range is undefined and
    // gives "inside" on Linux drivers, which painted boxes of flame into the air above the fire.
    if (width < 0.003)
        return 0.0;
    float body = 1.0 - smoothstep(width * 0.15, width, abs(w.x));
    return clamp(body * (0.35 + 1.35 * tongues) - w.y * 0.42, 0.0, 1.0);
}

vec3 fireColor(float heat) {
    vec3 c = mix(vec3(0.0), vec3(0.62, 0.06, 0.0), smoothstep(0.04, 0.3, heat));
    c = mix(c, vec3(1.0, 0.36, 0.02), smoothstep(0.25, 0.55, heat));
    c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.5, 0.82, heat));
    return mix(c, vec3(1.0, 0.95, 0.76), smoothstep(0.8, 1.0, heat));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.006, 0.004) * param3 * (nearness - 0.45);
    vec3 aux = texture(tex1, uv).rgb;
    // the lake moves softly; the pointer draws rings on it
    float lake = smoothstep(0.5, 1.0, aux.b);
    vec2 wave = vec2(vnoise(vec2(uv.x * 40.0, uv.y * 190.0 - time * 0.7)) - 0.5,
                     vnoise(vec2(uv.x * 90.0 + 4.0, uv.y * 260.0 + time * 0.9)) - 0.5) * vec2(0.003, 0.0035);
    vec2 m = coverUv(mouse * resolution);
    float md = length((uv - m) * vec2(1.78, 4.0));
    wave.y += sin(md * 80.0 - time * 7.0) * exp(-md * 8.0) * smoothstep(0.0, 0.03, md) * smoothstep(0.004, 0.05, length(mouse - 0.5)) * 0.006;
    vec2 shifted = uv + wave * lake;
    vec3 col = texture(tex0, texture(tex1, shifted).b > 0.5 || lake < 0.5 ? shifted : uv).rgb;
    vec2 p = vec2((uv.x - FIRE.x) * 16.0 / 9.0, FIRE.y - uv.y); // fire centred, y up

    float pulse = vnoise(vec2(time * 6.0, 2.0)) * 0.6 + vnoise(vec2(time * 13.0, 8.0)) * 0.4;
    float reach = exp(-length(p * vec2(0.8, 1.2)) * 2.2);
    float lit = clamp((col.r - col.b) * 4.0, 0.0, 1.0);
    col *= 1.0 + lit * (pulse - 0.5) * mix(0.25, 0.8, reach) * param1;
    col += vec3(1.0, 0.36, 0.06) * reach * reach * (0.04 + 0.07 * pulse) * param1;
    // embers breathing
    float glow = vnoise(uv * 70.0 + vec2(time * 0.9, -time * 0.6));
    col = mix(col, col * vec3(0.9, 0.42, 0.2) * (0.35 + 0.9 * glow), aux.g);

    // the pointer is a torch, and its draught bends flames and sparks
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    float breeze = (mouse.x - 0.5) * touch;
    vec2 torch = (uv - m) * vec2(1.7778, 1.0);
    col += col * vec3(1.0, 0.85, 0.62) * exp(-dot(torch, torch) * 26.0) * touch * 1.7;

    // sky stars twinkle
    float sky = (1.0 - step(0.01, aux.r)) * smoothstep(0.35, 0.8, dot(col, vec3(0.333)));
    col *= 1.0 + sky * 0.45 * (vnoise(uv * 55.0 + vec2(time * 1.3, -time * 0.9)) * 2.0 - 1.0);

    // flames, hidden behind whatever stands in front of the fire
    float open_ = 1.0 - smoothstep(FIRE_NEAR + 0.012, FIRE_NEAR + 0.022, aux.r) * smoothstep(0.1, 0.0, p.y);
    float size = 0.23 * param2;
    vec2 q = p / max(size, 0.01);
    q.x -= breeze * 0.75 * max(q.y, 0.0) * max(q.y, 0.0);
    float heat = flame(q * vec2(1.25, 1.0), 1.0) * 0.8
               + flame((q - vec2(-0.2, -0.03)) * vec2(2.0, 1.45), 5.0) * 0.55
               + flame((q - vec2(0.22, -0.05)) * vec2(2.2, 1.7), 11.0) * 0.5;
    heat = clamp(heat, 0.0, 1.0) * open_;
    // loose flamelets tearing off above the flames
    vec2 up = vec2(q.x * 3.4 + sin(q.y * 3.0 - time * 4.0) * 0.45, q.y * 2.3 - time * 3.6);
    float loose = smoothstep(0.66, 0.84, fbm(up)) * smoothstep(0.65, 0.95, q.y) * (1.0 - smoothstep(1.15, 1.75, q.y)) * exp(-q.x * q.x * 7.0);
    heat = max(heat, loose * 0.55 * open_);
    // dark rifts running through the body of the fire
    float rift = vnoise(vec2(q.x * 7.5 + vnoise(q * 3.0 - time) * 2.0, q.y * 3.2 - time * 5.2));
    heat *= 0.74 + 0.46 * rift;
    vec3 fire = fireColor(heat);
    col = col * (1.0 - smoothstep(0.1, 0.8, heat) * 0.4) + fire * smoothstep(0.02, 0.4, heat) * 0.85;
    col += vec3(1.0, 0.42, 0.08) * exp(-length(p - vec2(0.0, size * 0.35)) / max(size, 0.01) * 2.6) * 0.16 * (0.8 + 0.4 * pulse);

    // single embers torn loose: each rises on its own winding way, cools and goes out
    for (int i = 0; i < 22; ++i) {
        float fi = float(i);
        float rate = 0.22 + 0.28 * hash11(fi * 3.1 + 1.0);
        float life = time * rate + hash11(fi * 7.7);
        float run = floor(life), age = fract(life);
        float h = hash11(fi * 13.0 + run * 0.71), h2 = hash11(fi * 5.0 + run * 1.37 + 4.0);
        if (h2 > 0.4 * param4 + 0.1)
            continue;
        float reachUp = 0.16 + 0.34 * h;
        float rise = age * (1.35 - 0.35 * age) * reachUp;
        float sway = sin(age * (5.0 + 4.0 * h2) + h * 20.0) * 0.022 * age + (h - 0.5) * 0.11 * age;
        vec2 at = vec2((h2 * 2.5 - 0.4) * 0.05 + sway + breeze * 0.9 * rise, 0.045 + rise);
        vec2 d = p - at;
        if (abs(d.x) > 0.02 || abs(d.y) > 0.03)
            continue;
        // drawn out a little along its way
        float lean = cos(age * (5.0 + 4.0 * h2) + h * 20.0) * 0.35;
        d.x -= d.y * lean;
        float size = 0.0016 + 0.0012 * h;
        float spark = exp(-(d.x * d.x / (size * size) + d.y * d.y / (size * size * 4.5)));
        float glow_ = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.45, 1.0, age));
        col += mix(vec3(1.0, 0.72, 0.28), vec3(0.85, 0.2, 0.02), age) * spark * glow_ * 1.5;
    }
    // thin smoke
    float smoke = fbm(vec2(p.x * 7.0 - p.y * 2.0, p.y * 4.0 - time * 0.55));
    float plume = exp(-wSq(p.x - p.y * 0.12) / (0.004 + p.y * p.y * 0.09)) * smoothstep(0.18, 0.4, p.y) * (1.0 - smoothstep(0.45, 0.85, p.y));
    col = mix(col, vec3(0.11, 0.1, 0.1), clamp((smoke - 0.4) * plume * 0.45, 0.0, 0.22));
    fragColor = vec4(col, 1.0);
}
