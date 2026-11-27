// Quiet winter night: mountains, a lit cabin and falling snow.
float ridgeLine(float x, float seed, float scale) {
    return vnoise(vec2(x * scale, seed)) * 0.65 + vnoise(vec2(x * scale * 2.7, seed + 3.0)) * 0.25
         + vnoise(vec2(x * scale * 8.0, seed + 7.0)) * 0.1;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = vec2((fragCoord.x - 0.5 * iResolution.x) / iResolution.y, fragCoord.y / iResolution.y);
    float par = mouse.x - 0.5;
    vec3 col = mix(color1.rgb, color1.rgb * 0.18, smoothstep(0.25, 1.0, uv.y));
    vec2 moon = uv - vec2(-0.45, 0.78);
    col += vec3(0.85, 0.9, 1.0) * (smoothstep(0.05, 0.046, length(moon)) * 0.85 + exp(-length(moon) * 9.0) * 0.22);

    for (int i = 0; i < 3; ++i) {
        float k = float(i) / 2.0;
        float x = uv.x + par * (0.008 + k * 0.03);
        float line = 0.44 - k * 0.24 + ridgeLine(x, 3.0 + float(i) * 8.0, 1.8 + k) * (0.34 - k * 0.2);
        if (uv.y < line) {
            float depth = line - uv.y;
            float cap = smoothstep(0.09, 0.0, depth + (vnoise(vec2(x * 28.0, uv.y * 14.0)) - 0.5) * 0.09);
            vec3 rock = mix(color1.rgb * 0.62, vec3(0.012, 0.022, 0.045), k);
            vec3 white = mix(color1.rgb * 1.5, vec3(0.2, 0.27, 0.4), k);
            col = mix(rock, white, cap);
            col = mix(col, color1.rgb * 0.75, smoothstep(0.03, 0.22, depth) * (0.55 - k * 0.3));
        }
    }

    float x = uv.x + par * 0.06;
    float ground = 0.13 + 0.035 * sin(x * 2.6 + 1.0) + vnoise(vec2(x * 4.0, 1.0)) * 0.02;
    if (uv.y < ground)
        col = mix(vec3(0.07, 0.11, 0.2), vec3(0.28, 0.37, 0.54), smoothstep(ground - 0.14, ground, uv.y));

    // cabin
    float base = 0.13 + 0.035 * sin(0.42 * 2.6 + 1.0);
    vec2 c = vec2(x - 0.42, uv.y - base);
    if (abs(c.x) < 0.062 && c.y > -0.005 && c.y < 0.06)
        col = vec3(0.035, 0.022, 0.025);
    float roof = c.y - 0.052;
    if (roof > 0.0 && roof < 0.05 - abs(c.x) * 0.62)
        col = roof > 0.035 - abs(c.x) * 0.62 ? vec3(0.42, 0.5, 0.66) : vec3(0.025, 0.016, 0.02);
    float flicker = 0.9 + 0.1 * vnoise(vec2(time * 3.0, 0.0));
    vec2 w = vec2(abs(c.x) - 0.028, c.y - 0.025);
    if (max(abs(w.x), abs(w.y)) < 0.012 && min(abs(w.x), abs(w.y)) > 0.0015)
        col = color2.rgb * flicker;
    col += color2.rgb * exp(-length(c - vec2(0.0, 0.015)) * 17.0) * 0.28 * flicker;

    float wind = param2;
    for (int i = 0; i < 6; ++i) {
        float k = float(i) / 5.0;
        float scale = mix(34.0, 6.0, k);
        vec2 g = vec2(uv.x + par * k * 0.08, uv.y) * scale;
        g.y += time * (0.35 + k * 0.75);
        g.x += time * wind * (0.2 + k * 0.4) + sin(g.y * 0.7 + time * 0.5 + float(i)) * 0.35;
        vec2 id = floor(g);
        float h = hash21(id + float(i) * 31.0);
        if (h < 0.3 * param1) {
            vec2 center = vec2(0.25) + 0.5 * hash22(id + float(i));
            float size = 0.07 + 0.08 * fract(h * 41.0);
            float flake = smoothstep(size, size * (k > 0.75 ? 0.05 : 0.4), length(fract(g) - center));
            col = mix(col, vec3(0.88, 0.92, 1.0), flake * (0.45 + 0.45 * (1.0 - abs(k - 0.5))));
        }
    }
    color = vec4(col, 1.0);
}
