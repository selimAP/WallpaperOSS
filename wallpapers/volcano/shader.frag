//! Sleeping Volcano | A volcano with glowing lava streams, smoke and embers. | Lava=#ff4d12; Lava glow=#ffc23d; Night=#150f28 | Eruption:0:2:1; Smoke:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float pulse = 0.85 + 0.15 * sin(time * 1.3) * vnoise(vec2(time * 2.0, 3.0));
    vec3 col = mix(color3.rgb * 1.7, color3.rgb * 0.5, smoothstep(-0.2, 0.5, uv.y)) + wStars(uv, 40.0, 0.1);
    vec2 crater = vec2(0.0, 0.1);
    col += color1.rgb * exp(-length((uv - crater) * vec2(1.0, 1.3)) * 4.5) * 0.65 * pulse * param1;
    vec2 s = uv - crater;
    if (s.y > -0.02) {
        float spread = 0.06 + max(s.y, 0.0) * 0.75;
        float drift = s.x - max(s.y, 0.0) * max(s.y, 0.0) * 0.9;
        float n = fbm(vec2(drift * 9.0, s.y * 7.0 - time * 0.28) + fbm(s * 5.0 - time * 0.1) * 1.4);
        float smoke = smoothstep(spread, spread * 0.2, abs(drift) + (0.5 - n) * 0.24) * smoothstep(-0.02, 0.05, s.y);
        vec3 tint = mix(color1.rgb * 0.75, vec3(0.2, 0.17, 0.24) * (0.5 + n), smoothstep(0.0, 0.2, s.y));
        col = mix(col, tint, smoke * clamp(0.9 * param2, 0.0, 1.0));
    }
    float rough = (wRidge(uv.x * 16.0, 3.0) - 0.5) * 0.035;
    float ax = abs(uv.x);
    float slope = 0.1 - 0.5 * pow(max(ax - 0.065, 0.0), 0.82) + rough;
    if (ax < 0.065) slope -= 0.018 * (1.0 - ax / 0.065);
    float mountain = uv.y - slope;
    vec3 rock = color3.rgb * (0.28 + 0.4 * fbm(uv * vec2(14.0, 9.0)));
    float depth = max(slope - uv.y, 0.0);
    rock += color1.rgb * exp(-depth * 40.0) * exp(-ax * 7.0) * 0.5;
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        float start = (k - 1.5) * 0.032;
        float path = start + (k - 1.5) * depth * 0.55 + (vnoise(vec2(depth * 14.0, k * 9.0)) - 0.5) * 0.12 * smoothstep(0.0, 0.15, depth);
        float d = abs(uv.x - path);
        float len = 0.2 + 0.2 * hash11(k + 2.0);
        float flow = vnoise(vec2(k * 7.0, depth * 38.0 - time * 0.7));
        float strength = smoothstep(len * param1, len * param1 * 0.3, depth);
        rock += mix(color1.rgb, color2.rgb, flow) * (smoothstep(0.007 + depth * 0.018, 0.0, d) * (0.6 + flow * 0.7) + exp(-d * 55.0) * 0.28) * strength * pulse;
    }
    col = mix(col, rock, wFill(mountain));
    col += color2.rgb * exp(-length((uv - vec2(0.0, 0.082)) * vec2(1.0, 3.5)) * 24.0) * 0.9 * pulse * param1;
    for (int i = 0; i < 36; ++i) {
        float k = float(i);
        if (k > 18.0 * param1) break;
        float life = fract(time * (0.2 + 0.2 * hash11(k)) + hash11(k + 4.0));
        vec2 v = vec2((hash11(k + 1.0) - 0.5) * 0.55, 0.38 + 0.35 * hash11(k + 2.0));
        vec2 c = crater + v * life + vec2(0.0, -0.45 * life * life);
        col += color2.rgb * exp(-length(uv - c) * 280.0) * (1.0 - life) * 1.4;
    }
    float front = -0.36 + 0.07 * wRidge(uv.x * 5.0, 12.0);
    col = mix(col, color3.rgb * 0.12, wFill(uv.y - front));
    float lake = wOval(uv - vec2(-0.25, -0.41), vec2(0.35, 0.025));
    col = mix(col, color1.rgb * (0.4 + 0.8 * fbm(uv * vec2(18.0, 70.0) + vec2(time * 0.2, 0.0))), wFill(lake));
    col += color1.rgb * exp(-max(lake, 0.0) * 28.0) * 0.15 * step(0.0, lake);
    color = vec4(col, 1.0);
}
