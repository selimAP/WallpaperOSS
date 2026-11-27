// A misty forest at night with drifting fireflies.
float pines(vec2 p, float spacing, float height, float seed) {
    float cell = floor(p.x / spacing);
    float inside = 0.0;
    for (int o = -1; o <= 1; ++o) {
        float c = cell + float(o);
        float h = hash11(c * 1.73 + seed);
        float x = (c + 0.2 + 0.6 * hash11(c + seed * 3.0)) * spacing;
        float tall = height * (0.55 + 0.75 * h);
        float y = p.y / tall;
        if (y < 0.0 || y > 1.0)
            continue;
        float tier = fract(y * 9.0 + h);
        float half_ = (1.0 - y) * spacing * 0.75 * (0.55 + 0.45 * (1.0 - tier));
        half_ = max(half_, spacing * 0.045 * step(y, 0.2));
        inside = max(inside, smoothstep(0.003, 0.0, abs(p.x - x) - half_));
    }
    return inside;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = vec2((fragCoord.x - 0.5 * iResolution.x) / iResolution.y, fragCoord.y / iResolution.y);
    float par = mouse.x - 0.5;
    vec3 fog = color2.rgb;
    vec3 col = mix(fog, fog * 0.18, smoothstep(0.25, 0.95, uv.y));
    vec2 moon = uv - vec2(0.38, 0.77);
    col += vec3(0.8, 0.9, 1.0) * (smoothstep(0.062, 0.058, length(moon)) * 0.9 + exp(-length(moon) * 8.0) * 0.3);

    for (int i = 0; i < 4; ++i) {
        float k = float(i) / 3.0;
        vec2 p = vec2(uv.x + par * (0.01 + k * 0.05), uv.y);
        float ground = 0.3 - k * 0.27 + vnoise(vec2(p.x * 2.5, float(i) * 7.0)) * 0.07;
        float shape = max(pines(vec2(p.x, p.y - ground + 0.03), 0.075 + k * 0.1, 0.2 + k * 0.4, float(i) * 19.0 + 1.0),
                          smoothstep(0.003, 0.0, p.y - ground));
        vec3 layerColor = mix(fog * 0.62, vec3(0.002, 0.01, 0.012), pow(k, 0.6));
        col = mix(col, layerColor, shape);
        float mist = fbm(vec2(p.x * 2.0 + time * 0.02 * (1.0 + k), p.y * 7.0 + float(i) * 3.0));
        col = mix(col, fog, smoothstep(0.35, 0.9, mist) * smoothstep(ground + 0.16, ground - 0.04, uv.y) * 0.45 * (1.0 - k * 0.8));
    }

    float amount = param1;
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float scale = 5.0 + k * 3.5;
        vec2 g = (uv + vec2(par * (0.06 - k * 0.015), 0.0)) * scale;
        g += vec2(time * 0.04 * (k - 1.0), -time * 0.03);
        vec2 base = floor(g);
        for (int x = -1; x <= 1; ++x) {
            for (int y = -1; y <= 1; ++y) {
                vec2 id = base + vec2(float(x), float(y));
                float h = hash21(id + k * 57.0);
                if (h > 0.5 * amount)
                    continue;
                float t = time * param2 * (0.3 + hash11(h * 77.0) * 0.5) + h * 100.0;
                vec2 pos = id + 0.5 + vec2(sin(t) + 0.4 * sin(t * 2.3), cos(t * 0.8) + 0.4 * sin(t * 1.7)) * 0.35;
                float d = length(g - pos) / scale;
                float pulse = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(t * 2.2 + h * 40.0), 2.0);
                float reach = smoothstep(1.2, 0.3, length(g - pos));
                float height = smoothstep(0.85, 0.45, uv.y);
                col += color1.rgb * (smoothstep(0.0075 - k * 0.0016, 0.001, d) * 1.6 + 0.004 / (d + 0.008) * 0.4) * pulse * reach * height;
            }
        }
    }
    color = vec4(col, 1.0);
}
