//! Floating Archive | Floating library islands connected by ribbons of pages. | Lavender=#b8a1e3; Parchment=#f3e3c3; Dusk blue=#39407a | Floating:0:2:1; Pages:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color2.rgb * 0.95, color1.rgb * 0.8, smoothstep(-0.45, 0.0, uv.y));
    col = mix(col, color3.rgb, smoothstep(-0.05, 0.5, uv.y)) + wStars(uv, 34.0, 0.1) * smoothstep(0.0, 0.35, uv.y);
    col = mix(col, color2.rgb, smoothstep(0.45, 0.85, fbm(uv * vec2(2.0, 5.0) + vec2(time * 0.015, 0.0))) * 0.45 * smoothstep(0.35, -0.1, uv.y));
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        vec3 spec = i == 0 ? vec3(-0.05, 0.19, 0.45) : i == 1 ? vec3(-0.58, 0.02, 0.7) : i == 2 ? vec3(0.55, 0.05, 0.85) : vec3(0.08, -0.2, 1.15);
        float s = spec.z;
        vec2 c = spec.xy + vec2((mouse.x - 0.5) * 0.06 * s, 0.016 * param1 * sin(time * 0.5 + k * 2.1));
        vec2 q = (uv - c) / s;
        float depth = clamp(1.1 - s, 0.0, 0.7);
        float under = max(q.y, -q.y - 0.17 * (1.0 - pow(abs(q.x) / 0.2, 1.3)) - 0.05 * (vnoise(vec2(q.x * 32.0, k)) - 0.5));
        under = max(under, abs(q.x) - 0.2);
        vec3 rock = mix(color3.rgb * (0.4 + 0.35 * vnoise(q * vec2(30.0, 55.0))), col, depth);
        col = mix(col, rock, wFill(under * s));
        col = mix(col, mix(color3.rgb * 0.55 + color1.rgb * 0.2, col, depth), wFill(wBox(q - vec2(0.0, 0.006), vec2(0.205, 0.008)) * s));
        for (int t = 0; t < 3; ++t) {
            float j = float(t) - 1.0;
            float h = 0.07 + (t == 1 ? 0.07 : 0.025 * hash11(k + j * 3.0));
            vec2 b = q - vec2(j * 0.095, h + 0.01);
            float tower = wBox(b, vec2(0.033, h));
            float roof = max(-(b.y - h), b.y - h - 0.07 + abs(b.x) * 1.7);
            vec3 stone = mix(color2.rgb * 0.7 * (0.75 + 0.35 * smoothstep(0.03, -0.03, b.x)), col, depth);
            col = mix(col, stone, wFill(tower * s));
            col = mix(col, mix(color3.rgb * 0.7 + vec3(0.12, 0.0, 0.05), col, depth), wFill(roof * s));
            vec2 w = vec2(b.x * 55.0, b.y * 38.0);
            float pane = step(abs(b.x), 0.022) * step(abs(b.y), h - 0.018) * step(0.3, fract(w.x)) * step(0.4, fract(w.y));
            col += vec3(1.0, 0.72, 0.35) * pane * step(0.45, hash21(floor(w) + k * 9.0 + j)) * (1.0 - depth) * 0.75;
        }
    }
    for (int i = 0; i < 46; ++i) {
        float k = float(i);
        if (k > 23.0 * param2) break;
        float t = fract(k / 23.0 + time * 0.018 + 0.013 * k);
        vec2 c = vec2(mix(-1.0, 1.0, t), 0.12 * sin(t * 7.0 + 1.0) - 0.05 + 0.05 * (hash11(k) - 0.5));
        vec2 q = wRot(sin(time * 1.3 + k) * 0.8 + k) * (uv - c);
        float flap = 0.35 + 0.65 * abs(sin(time * 2.2 + k * 1.7));
        float page = wBox(q, vec2(0.015 * flap, 0.01));
        col = mix(col, color2.rgb * (0.9 + 0.25 * flap), wFill(page));
        col += color2.rgb * exp(-max(page, 0.0) * 90.0) * 0.08;
    }
    color = vec4(col, 1.0);
}
