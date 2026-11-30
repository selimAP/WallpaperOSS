// Rendered night camp (tools/scenes/campfire.py) with live flames, sparks and flickering light.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: embers

const vec2 FIRE = vec2(0.4942, 0.852); // foot of the flames in the picture
const float FIRE_NEAR = 0.873;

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
    float body = smoothstep(width, width * 0.15, abs(w.x));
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
    vec3 col = texture(tex0, uv).rgb;
    vec2 p = vec2((uv.x - FIRE.x) * 16.0 / 9.0, FIRE.y - uv.y); // fire centred, y up

    float pulse = vnoise(vec2(time * 6.0, 2.0)) * 0.6 + vnoise(vec2(time * 13.0, 8.0)) * 0.4;
    float reach = exp(-length(p * vec2(0.8, 1.2)) * 2.2);
    float lit = clamp((col.r - col.b) * 4.0, 0.0, 1.0);
    col *= 1.0 + lit * (pulse - 0.5) * mix(0.25, 0.8, reach) * param1;
    col += vec3(1.0, 0.36, 0.06) * reach * reach * (0.04 + 0.07 * pulse) * param1;
    // embers breathing
    float glow = vnoise(uv * 70.0 + vec2(time * 0.9, -time * 0.6));
    col = mix(col, col * vec3(0.9, 0.42, 0.2) * (0.35 + 0.9 * glow), aux.g);

    // sky stars twinkle
    float sky = (1.0 - step(0.01, aux.r)) * smoothstep(0.35, 0.8, dot(col, vec3(0.333)));
    col *= 1.0 + sky * 0.45 * (vnoise(uv * 55.0 + vec2(time * 1.3, -time * 0.9)) * 2.0 - 1.0);

    // flames, hidden behind whatever stands in front of the fire
    float open_ = 1.0 - smoothstep(FIRE_NEAR + 0.012, FIRE_NEAR + 0.022, aux.r) * smoothstep(0.1, 0.0, p.y);
    float size = 0.23 * param2;
    vec2 q = p / max(size, 0.01);
    float heat = flame(q * vec2(1.25, 1.0), 1.0) * 0.8
               + flame((q - vec2(-0.2, -0.03)) * vec2(2.0, 1.45), 5.0) * 0.55
               + flame((q - vec2(0.22, -0.05)) * vec2(2.2, 1.7), 11.0) * 0.5;
    heat = clamp(heat, 0.0, 1.0) * open_;
    vec3 fire = fireColor(heat);
    col = col * (1.0 - smoothstep(0.1, 0.8, heat) * 0.4) + fire * smoothstep(0.02, 0.4, heat) * 0.85;
    col += vec3(1.0, 0.42, 0.08) * exp(-length(p - vec2(0.0, size * 0.35)) / max(size, 0.01) * 2.6) * 0.16 * (0.8 + 0.4 * pulse);

    // sparks carried up by the heat
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        vec2 g = p * (21.0 + fi * 9.0);
        g.y -= time * (3.2 + fi * 1.4);
        g.x += sin(g.y * 0.55 + time * (1.1 + fi * 0.3) + fi * 2.0) * 0.8;
        vec2 id = floor(g), f = fract(g) - 0.5 - (hash22(id + fi * 23.0) - 0.5) * 0.6;
        float spread = 0.03 + max(p.y, 0.0) * 0.28;
        float column = exp(-p.x * p.x / (spread * spread)) * smoothstep(0.02, 0.12, p.y) * exp(-p.y * 3.1);
        float spark = exp(-dot(f, f * vec2(1.0, 0.45)) * 190.0) * step(0.86, hash21(id + fi * 61.0));
        col += vec3(1.0, 0.55, 0.14) * spark * column * param4 * 2.4;
    }
    // thin smoke
    float smoke = fbm(vec2(p.x * 7.0 - p.y * 2.0, p.y * 4.0 - time * 0.55));
    float plume = exp(-wSq(p.x - p.y * 0.12) / (0.004 + p.y * p.y * 0.09)) * smoothstep(0.18, 0.4, p.y) * (1.0 - smoothstep(0.45, 0.85, p.y));
    col = mix(col, vec3(0.11, 0.1, 0.1), clamp((smoke - 0.35) * plume * 0.7, 0.0, 0.4));
    fragColor = vec4(col, 1.0);
}
