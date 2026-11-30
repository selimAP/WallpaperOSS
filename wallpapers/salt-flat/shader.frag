//! Salt Flat Signal | A mirror-like salt desert, a lonely radio mast and a low moon. | Copper=#c8753d; Teal=#1e5f6b; Ivory=#efe6d5 | Clouds:0:2:1; Signal pulse:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float horizon = -0.1;
    bool low = uv.y < horizon;
    vec2 p = uv;
    if (low) p.y = 2.0 * horizon - uv.y;
    if (low) p.x += 0.003 * sin(uv.y * 300.0 + time) * smoothstep(horizon, -0.5, uv.y);
    float h = p.y - horizon;
    vec3 col = mix(color1.rgb, color2.rgb, smoothstep(0.0, 0.28, h));
    col = mix(col, color2.rgb * 0.35, smoothstep(0.25, 0.6, h));
    col += wStars(p, 40.0, 0.12) * smoothstep(0.2, 0.45, h);
    vec2 moon = vec2(-0.36 - (mouse.x - 0.5) * 0.03, 0.04);
    float md = length(p - moon);
    col = mix(col, color3.rgb * (0.85 + 0.15 * fbm((p - moon) * 30.0)), wFill(md - 0.105));
    col += color3.rgb * exp(-md * 8.0) * 0.18;
    float cloud = fbm(vec2(p.x * 1.4 + time * 0.012, h * 16.0));
    col = mix(col, mix(color1.rgb * 1.2, color3.rgb, 0.25), smoothstep(0.52, 0.8, cloud) * smoothstep(0.02, 0.1, h) * smoothstep(0.34, 0.14, h) * 0.8 * param1);
    col = mix(col, color2.rgb * 0.25, wFill(h - 0.025 * wRidge(p.x * 4.0, 6.0) * smoothstep(0.0, 0.5, abs(p.x))));
    vec2 m = p - vec2(0.34, horizon);
    float width = 0.045 * (1.0 - m.y / 0.46);
    float mast = min(wSeg(m, vec2(-0.045, 0.0), vec2(0.0, 0.46)), wSeg(m, vec2(0.045, 0.0), vec2(0.0, 0.46)));
    float cell = fract(m.y * 18.0);
    float brace = abs(abs(m.x) - width * abs(cell * 2.0 - 1.0)) - 0.0006;
    mast = min(mast - 0.0014, max(brace, max(m.y - 0.45, -m.y)));
    col = mix(col, vec3(0.03, 0.035, 0.045), wFill(mast));
    float blink = pow(0.5 + 0.5 * sin(time * 2.0), 6.0);
    float dist = length(m - vec2(0.0, 0.465));
    col += vec3(1.0, 0.2, 0.1) * (wFill(dist - 0.005) * (0.4 + blink) + exp(-dist * 32.0) * blink * 0.5);
    float wave = fract(time * 0.18);
    col += color3.rgb * smoothstep(0.004, 0.0, abs(dist - wave * 0.3)) * (1.0 - wave) * 0.25 * param2 * step(0.0, m.y - 0.35);
    if (low) {
        col *= 0.72;
        vec2 g = vec2(uv.x / (horizon - uv.y + 0.03), 0.35 / (horizon - uv.y + 0.03));
        float cracks = smoothstep(0.045, 0.0, abs(vnoise(g * 2.2) - 0.5)) * smoothstep(horizon - 0.08, -0.5, uv.y);
        col = mix(col, color3.rgb * 0.55, cracks * 0.45);
    }
    col += color3.rgb * exp(-abs(uv.y - horizon) * 90.0) * 0.18;
    color = vec4(col, 1.0);
}
