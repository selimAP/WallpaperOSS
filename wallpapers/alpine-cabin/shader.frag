// A cabin below the peaks (tools/scenes/alpine-cabin.py): falling snow, chimney smoke, firelight, evening stars.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps and windows, b: ground or glass
vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    vec3 col = texture(tex0, uv).rgb;
    float far_ = 1.0 - smoothstep(0.004, 0.03, nearness); // sky and the distant range
    // first stars above the peaks
    vec2 g = p * 85.0;
    vec2 e = fract(g) - 0.2 - 0.6 * hash22(floor(g));
    float open_ = far_ * smoothstep(0.12, 0.26, col.b - col.r * 0.55) * (1.0 - smoothstep(0.1, 0.34, uv.y))
                  * (1.0 - smoothstep(0.005, 0.02, abs(dot(col - texture(tex0, uv, 3.0).rgb, vec3(0.333)))));
    col += vec3(0.8, 0.86, 1.0) * exp(-dot(e, e) * 320.0) * step(0.9, hash21(floor(g) + 5.0)) * open_
           * (0.4 + 0.12 * sin(time * 1.4 + hash21(floor(g)) * 40.0));
    // thin cloud drifting past the summits
    float veil = fbm(vec2(p.x * 1.9 - time * 0.009, p.y * 8.0 + vnoise(p * 3.0)));
    col = mix(col, vec3(0.34, 0.38, 0.52), smoothstep(0.5, 0.85, veil) * far_ * exp(-wSq((uv.y - 0.42) * 6.5)) * 0.55 * param3);

    // the fire inside makes the windows and the snow before them flicker
    float flick = vnoise(vec2(time * 5.5, 1.0)) * 0.6 + vnoise(vec2(time * 12.0, 4.0)) * 0.4 - 0.5;
    float window_ = smoothstep(0.55, 1.0, aux.g);
    col *= 1.0 + window_ * flick * 0.18;
    float warm = clamp((col.r - col.b) * 2.6, 0.0, 1.0);
    col *= 1.0 + warm * flick * 0.1 * smoothstep(0.45, 0.6, uv.x) * smoothstep(0.35, 0.6, uv.y);
    col += col * vec3(1.0, 0.7, 0.35) * texture(tex1, uv, 5.0).g * flick * 0.3;
    // snow crystals glint where the light is
    vec2 sg = vec2(uv.x * 1.7778, uv.y) * 120.0;
    float glint = step(0.985, hash21(floor(sg))) * wSq(wSq(0.5 + 0.5 * sin(time * 1.3 + hash21(floor(sg) + 2.0) * 40.0)));
    vec2 se = fract(sg) - 0.5;
    col += vec3(0.8, 0.88, 1.0) * glint * exp(-dot(se, se) * 60.0) * smoothstep(0.5, 1.0, aux.b) * smoothstep(0.66, 0.8, uv.y) * 0.35;

    // smoke from the chimney, rising and leaning with the wind
    vec2 s = p - vec2(0.6025 * 1.7778, 0.2448);
    float rise = -s.y / 0.26;
    if (rise > 0.0 && rise < 1.0 && abs(s.x) < 0.4) {
        float lean = rise * rise * 0.2 + (fbm(vec2(rise * 2.4 - time * 0.16, 3.0)) - 0.5) * 0.12 * rise;
        float x = (s.x - lean) / (0.012 + rise * 0.07);
        float puff = fbm(vec2(x * 1.4 + rise * 2.0, rise * 7.0 - time * 0.7));
        float smoke = exp(-x * x * 1.3) * smoothstep(0.34, 0.72, puff) * smoothstep(0.0, 0.07, rise) * (1.0 - rise);
        col = mix(col, vec3(0.5, 0.5, 0.58) + vec3(0.12, 0.04, 0.0) * (1.0 - rise), clamp(smoke * 1.1 * param2, 0.0, 0.8));
    }

    // snow in six depths: a fine veil far off, large soft flakes close to the viewer
    float wind = sin(time * 0.06) * 0.6 + (vnoise(vec2(time * 0.1, 2.0)) - 0.5);
    for (int i = 0; i < 6; ++i) {
        float fi = float(i);
        float depth = i == 0 ? 0.004 : 0.1 + fi * 0.17; // nearness of this layer
        if (nearness > depth + 0.1)
            continue;
        float cells = 66.0 - fi * 11.0;
        vec2 q = p * cells;
        q.y -= time * (0.42 + fi * 0.16);
        q.x += sin(q.y * 0.5 + time * (0.35 + 0.06 * fi) + fi * 2.0) * 0.4 - wind * time * 0.07 + fi * 7.3;
        vec2 id = floor(q), f = fract(q) - 0.25 - 0.5 * hash22(id + fi * 31.0);
        if (hash21(id + fi * 11.0) > 0.42 * param1)
            continue;
        float size = (0.028 + 0.1 * wSq(fi / 5.0)) * (0.7 + 0.6 * hash21(id + 3.0));
        float soft = i >= 4 ? 0.9 : 0.5;
        float flake = 1.0 - smoothstep(size * (1.0 - soft), size * (1.0 + soft * 0.35), length(f));
        vec3 lit = vec3(0.46, 0.55, 0.75) + texture(tex0, uv, 5.0).rgb * 0.75;
        col = mix(col, lit, flake * (i >= 4 ? 0.4 : 0.7));
    }
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
