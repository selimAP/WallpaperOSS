// Waves of cut paper in layers: real paper grain, soft shadows between the sheets, a paper sun.
float edge(float x, float k, float t) {
    float speed = (0.13 + 0.035 * k) * (mod(k, 2.0) < 0.5 ? 1.0 : -1.0);
    float swell = param2 * (0.026 + 0.004 * k);
    float freq = 5.6 - k * 0.38;
    float a = x * freq + t * speed * 3.0 + k * 1.9;
    // crests lean forward like breaking waves
    float wave = sin(a + 0.65 * sin(a));
    float small_ = sin(x * freq * 2.7 - t * speed * 4.0 + k) * 0.22;
    return 0.1 - k * 0.093 + (wave + small_) * swell + 0.012 * sin(x * 1.3 + k * 3.0 + t * 0.09);
}

vec3 paper(vec3 base, vec2 p, float k) {
    float fibres = vnoise(p * vec2(260.0, 410.0) + k * 7.0) - 0.5;
    float clumps = fbm(p * 34.0 + k * 13.0) - 0.47;
    float long_ = vnoise(vec2(p.x * 90.0 + p.y * 40.0, p.y * 22.0 - p.x * 9.0) + k) - 0.5;
    return base * (1.0 + fibres * 0.075 + clumps * 0.13 + long_ * 0.05);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = wUv(mouse * resolution);
    float t = time * param1;
    // the pointer moves the lamp, so all shadows follow it
    vec2 lamp = mix(vec2(-0.45, 0.55), m, touch);
    vec3 col = paper(color4.rgb, uv, 9.0) * (1.04 - 0.28 * length(uv - lamp * 0.5) * 0.6);

    // sun made of two rings of paper
    vec2 sun = vec2(0.38, 0.22 + 0.012 * sin(t * 0.2));
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float radius = 0.165 - k * 0.035;
        vec2 drop = normalize(sun - lamp + 0.0001) * (0.018 + 0.004 * k);
        col *= 1.0 - 0.2 * smoothstep(0.03, -0.012, length(uv - sun - drop) - radius) * smoothstep(-0.002, 0.002, length(uv - sun) - radius);
        vec3 tone = mix(mix(color3.rgb, color4.rgb, 0.55), color3.rgb, k * 0.5);
        vec3 sheet = paper(tone, uv, k + 20.0) * (0.96 + 0.1 * clamp(dot(normalize(uv - sun + 0.0001), normalize(lamp - sun)), -1.0, 1.0) * smoothstep(radius - 0.025, radius, length(uv - sun)));
        col = mix(col, sheet, wFill(length(uv - sun) - radius));
    }

    for (int i = 0; i < 8; ++i) {
        float k = float(i);
        vec2 toLight = lamp - vec2(uv.x, edge(uv.x, k, t));
        vec2 drop = -normalize(toLight + 0.0001) * vec2(0.03, 0.036);
        // shadow thrown by this sheet onto everything behind it
        float shadowEdge = edge(uv.x - drop.x, k, t) + max(drop.y, -0.01) + 0.006;
        float d = uv.y - shadowEdge;
        float y = edge(uv.x, k, t);
        col *= 1.0 - 0.36 * smoothstep(0.045, -0.008, d) * smoothstep(-0.001, 0.004, uv.y - y);
        float cover = wFill(uv.y - y);
        if (cover <= 0.0)
            continue;
        float mixIt = k / 7.0;
        vec3 tone = mix(color2.rgb, color1.rgb, smoothstep(0.0, 1.0, mixIt));
        if (i == 2 || i == 5)
            tone = mix(tone, color4.rgb, 0.22);
        vec2 p = uv + vec2(t * 0.003 * (mod(k, 2.0) - 0.5), 0.0);
        vec3 sheet = paper(tone, p, k);
        // the cut edge catches the light, deeper parts of each sheet lie in shade
        float below = y - uv.y;
        float facing = clamp(dot(normalize(vec2(-(edge(uv.x + 0.003, k, t) - y) / 0.003, 1.0)), normalize(toLight + 0.0001)), -1.0, 1.0);
        sheet += vec3(1.0, 0.96, 0.9) * exp(-below * 340.0) * (0.09 + 0.12 * facing);
        sheet *= 1.06 - 0.2 * smoothstep(0.0, 0.17, below);
        sheet *= 1.1 - 0.3 * smoothstep(0.1, 1.1, length(uv - lamp));
        // a printed line following the edge
        sheet += vec3(0.1) * exp(-wSq((below - 0.024) * 700.0)) * step(mod(k, 3.0), 0.5);
        col = mix(col, sheet, cover);
    }
    col *= 1.0 - 0.18 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
