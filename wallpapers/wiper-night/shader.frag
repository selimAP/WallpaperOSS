//! Windshield Wipers | Driving through a rainy city night, seen from the driver seat. | Neon one=#ff5fa2; Neon two=#37d0ff; Dashboard=#ffb347 | Rain:0:2:1; Wiper speed:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(vec3(0.05, 0.05, 0.1), vec3(0.015, 0.02, 0.05), smoothstep(-0.1, 0.4, uv.y));
    float sweep = 0.5 - 0.5 * cos(time * 1.7 * param2);
    float angle = mix(0.12, 2.5, sweep);
    vec2 pivot = vec2(-0.22, -0.4);
    vec2 rel = uv - pivot;
    float a = atan(rel.y, rel.x);
    float reach = length(rel);
    // time since the blade last passed this point (0 = just wiped)
    float period = 6.2831853 / max(1.7 * param2, 0.001);
    float target = clamp((a - 0.12) / 2.38, 0.0, 1.0);
    float phaseA = acos(1.0 - 2.0 * target) / 6.2831853;
    float cyc = fract(time / period);
    float since = min(fract(cyc - phaseA), fract(cyc - (1.0 - phaseA)));
    bool wiped = reach > 0.1 && reach < 0.74 && a > 0.12 && a < 2.5;
    float wet = wiped ? smoothstep(0.0, 0.45, since) : 1.0;
    vec2 distort = vec2(0.0);
    float drops = 0.0;
    for (int i = 0; i < 2; ++i) {
        vec2 g = uv * (20.0 + float(i) * 17.0) + float(i) * 5.0;
        vec2 id = floor(g);
        if (hash21(id + float(i) * 9.0) < 0.35 * param1) {
            vec2 d = fract(g) - 0.3 - 0.4 * hash22(id);
            float m = smoothstep(0.24, 0.12, length(d)) * smoothstep(0.0, 0.6, wet - hash21(id + 3.0) * 0.5);
            distort += d * m * 0.09;
            drops += m * (0.6 + 0.8 * smoothstep(0.0, 0.2, d.y));
        }
    }
    vec2 p = uv + distort + vec2((mouse.x - 0.5) * 0.03, 0.0);
    for (int i = 0; i < 22; ++i) {
        float k = float(i);
        float life = fract(hash11(k) + time * (0.035 + 0.05 * hash11(k + 3.0)));
        vec2 dir = vec2((hash11(k + 1.0) - 0.5) * 2.6, (hash11(k + 2.0) - 0.28) * 0.85);
        vec2 c = vec2(0.0, 0.03) + dir * life * life * 0.8;
        float r = 0.008 + life * life * 0.07;
        float d = length(p - c);
        vec3 tint = mod(k, 3.0) < 0.5 ? color1.rgb : mod(k, 3.0) < 1.5 ? color2.rgb : vec3(1.0, 0.72, 0.4);
        float soft = mix(0.85, 0.25, wet);
        col += tint * (smoothstep(r, r * soft, d) * 0.55 + exp(-d / r * 1.4) * 0.12) * smoothstep(0.0, 0.2, life) * smoothstep(1.0, 0.75, life);
    }
    if (p.y < 0.0) {
        float x = p.x / max(-p.y, 0.01);
        col += color2.rgb * smoothstep(0.09, 0.0, abs(abs(x) - 1.7)) * 0.2 * smoothstep(0.0, -0.15, p.y);
        col += vec3(0.5) * smoothstep(0.05, 0.0, abs(x)) * step(0.55, fract(0.3 / -p.y + time * 1.6)) * 0.35;
    }
    col += vec3(0.35, 0.45, 0.55) * drops * 0.22;
    col += vec3(0.05, 0.06, 0.08) * wet * fbm(uv * 9.0) * param1;
    for (int i = 0; i < 2; ++i) {
        vec2 pv = pivot + vec2(float(i) * 0.62, 0.0);
        vec2 end = pv + vec2(cos(angle), sin(angle)) * 0.72;
        float arm = min(wSeg(uv, pv, mix(pv, end, 0.65)) - 0.007, wSeg(uv, mix(pv, end, 0.18), end) - 0.0045);
        col = mix(col, vec3(0.006), wFill(arm));
    }
    // dashboard
    float dash = uv.y + 0.34 - 0.055 * cos((uv.x + 0.42) * 3.2) * smoothstep(0.55, 0.0, abs(uv.x + 0.42));
    col = mix(col, vec3(0.012, 0.011, 0.016), wFill(dash));
    col += color3.rgb * smoothstep(0.004, 0.0, abs(dash)) * 0.25;
    for (int i = 0; i < 2; ++i) {
        vec2 g = uv - vec2(-0.52 + float(i) * 0.19, -0.385);
        float d = length(g), ga = atan(g.y, g.x + 0.00001);
        col += color3.rgb * wFill(abs(d - 0.062) - 0.0018) * step(-0.5, g.y * 12.0 + 0.2) * 0.8;
        col += color3.rgb * step(0.8, fract(ga * 5.0)) * wFill(abs(d - 0.05) - 0.005) * step(-0.2, g.y * 12.0) * 0.5;
        float needle = 2.4 - 1.5 * vnoise(vec2(time * 0.35, float(i) * 7.0));
        col += color1.rgb * wFill(wSeg(g, vec2(0.0), vec2(cos(needle), sin(needle)) * 0.048) - 0.0017);
    }
    float wheel = abs(length((uv - vec2(-0.42, -0.62)) * vec2(0.92, 1.0)) - 0.29) - 0.02;
    col = mix(col, vec3(0.025, 0.022, 0.028) + color3.rgb * 0.05, wFill(wheel));
    color = vec4(col, 1.0);
}
