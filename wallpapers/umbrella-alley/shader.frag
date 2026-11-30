//! Umbrella Alley | A narrow lantern-lit alley in the rain. | Lanterns=#e4572e; Wet stone=#145c63; Night=#0e1116 | Rain:0:2:1; Lantern glow:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 p = uv - vec2((mouse.x - 0.5) * 0.04, 0.04);
    float side = abs(p.x);
    float depth = 0.22 / max(side, 0.07);
    vec3 col = mix(color2.rgb * 0.6, color3.rgb, smoothstep(-0.1, 0.45, p.y));
    if (side > 0.09 + max(p.y, 0.0) * 0.12) {
        vec2 w = vec2(depth * 5.0, p.y * depth * 7.0);
        float h = hash21(floor(w) + step(0.0, p.x) * 31.0);
        col = color3.rgb * (0.55 + 0.5 * vnoise(w * 4.0));
        float pane = wBox(fract(w) - 0.5, vec2(0.28, 0.32));
        if (h > 0.62)
            col = mix(col, mix(color1.rgb, vec3(1.0, 0.75, 0.4), fract(h * 9.0)) * (0.35 + 0.35 * fract(h * 5.0)), smoothstep(0.06, -0.02, pane));
    }
    float ground = -0.17 - side * 0.35;
    if (p.y < ground) {
        float wet = vnoise(vec2(p.x * 14.0, p.y * 70.0 + time * 0.4));
        col = color3.rgb + color2.rgb * 0.35 * wet + color1.rgb * exp(-side * 5.0) * smoothstep(0.35, 0.9, wet) * 0.55 * param2;
        vec2 g = vec2(p.x * 9.0, p.y * 34.0);
        vec2 id = floor(g);
        float phase = fract(time * 0.9 + hash21(id));
        float ring = abs(length((fract(g) - 0.5) * vec2(1.0, 1.6)) - phase * 0.45);
        col += vec3(0.5, 0.65, 0.7) * smoothstep(0.05, 0.0, ring) * (1.0 - phase) * 0.35 * step(0.6, hash21(id + 4.0));
    }
    for (int i = 0; i < 8; ++i) {
        float k = float(i);
        float z = 1.0 + k * 0.45;
        vec2 c = vec2((mod(k, 2.0) < 0.5 ? -0.5 : 0.5) / z, 0.33 / z + 0.01);
        vec2 q = p - c;
        q.x += sin(time * 0.9 + k) * 0.012 / z * (-q.y * z * 12.0);
        float d = wOval(q, vec2(0.045, 0.06) / z);
        vec3 paper = color1.rgb * (1.0 + 0.45 * smoothstep(0.05 / z, 0.0, abs(q.x))) * (0.85 + 0.15 * step(0.25, fract(q.y * z * 70.0)));
        col = mix(col, paper, wFill(d));
        col += color1.rgb * exp(-max(d, 0.0) * 26.0 * z) * 0.22 * param2;
    }
    // transparent umbrella
    vec2 u = uv - vec2(-0.02, -0.2);
    float canopy = max(length(u * vec2(1.0, 1.25)) - 0.14, -u.y + 0.005 * cos(u.x * 90.0));
    col = mix(col, col * 1.15 + vec3(0.06, 0.09, 0.1), wFill(canopy));
    col += vec3(0.55, 0.7, 0.75) * smoothstep(wPx * 1.5, 0.0, abs(canopy)) * 0.7;
    for (int i = -2; i <= 2; ++i)
        col += vec3(0.4, 0.55, 0.6) * smoothstep(wPx, 0.0, wSeg(u, vec2(0.0, 0.112), vec2(float(i) * 0.062, 0.004))) * 0.35;
    float legs = min(wSeg(u, vec2(-0.012, -0.16), vec2(-0.02, -0.24)), wSeg(u, vec2(0.016, -0.16), vec2(0.026, -0.24)));
    float figure = min(wBox(u - vec2(0.0, -0.1), vec2(0.026, 0.06)) - 0.012, legs - 0.007);
    col = mix(col, vec3(0.008, 0.012, 0.016), wFill(min(figure, wSeg(u, vec2(0.0, 0.11), vec2(0.0, -0.08)) - 0.0022)));
    vec2 r = vec2((uv.x + uv.y * 0.15) * 90.0, uv.y * 7.0 + time * 9.0);
    r.y += hash11(floor(r.x)) * 17.0;
    col += vec3(0.5, 0.65, 0.75) * step(1.0 - 0.14 * param1, hash21(floor(r))) * smoothstep(0.3, 0.0, abs(fract(r.x) - 0.5)) * fract(r.y) * 0.35;
    color = vec4(col, 1.0);
}
