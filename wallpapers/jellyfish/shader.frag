//! Deep Jellyfish | Glowing jellyfish pulsing through the dark ocean. | Glow one=#7de3ff; Glow two=#e27dff; Deep sea=#041126 | Pulse speed:0:2.5:1; Jellyfish:0.3:1:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color3.rgb * 0.45, color3.rgb * 2.0, smoothstep(-0.5, 0.55, uv.y));
    col += color1.rgb * pow(vnoise(vec2((uv.x - uv.y * 0.25) * 6.0 + time * 0.07, time * 0.04)), 3.0) * smoothstep(0.0, 0.55, uv.y) * 0.17;
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        if (k >= 7.0 * param2) break;
        float s = k < 1.0 ? 1.5 : 0.45 + 0.65 * hash11(k + 2.0);
        float t = time * param1 * (0.8 + 0.5 * hash11(k)) + k * 2.3;
        float beat = pow(0.5 + 0.5 * sin(t * 1.6), 2.0);
        vec2 c = vec2((fract(k * 0.618 + 0.55) - 0.5) * 1.55 + 0.05 * sin(time * 0.17 + k), fract(hash11(k + 7.0) + 0.3 + time * 0.008 * (0.5 + s)) * 1.4 - 0.65);
        vec2 away = c - wMouse();
        c += normalize(away + 0.001) * 0.1 * exp(-dot(away, away) * 12.0);
        vec2 q = (uv - c) / s;
        if (abs(q.x) > 0.25 || q.y > 0.18 || q.y < -0.4) continue;
        vec3 tint = mod(k, 2.0) < 0.5 ? color1.rgb : color2.rgb;
        vec2 radius = vec2(0.085 - 0.018 * beat, 0.072 + 0.012 * beat);
        float rim = -radius.y * 0.12 + 0.009 * sin(q.x * 135.0) * (0.4 + beat);
        float dome = max(wOval(q, radius), rim - q.y);
        float inside = clamp(1.0 - length(q / radius), 0.0, 1.0);
        col += tint * wFill(dome * s) * (0.16 + 0.35 * (1.0 - inside));
        col += tint * (wFill((abs(dome) - 0.0018) * s) * 0.75 + exp(-max(dome, 0.0) * 45.0) * 0.18);
        col += tint * wFill((max(wOval(q - vec2(0.0, 0.012), radius * 0.52), -q.y) ) * s) * 0.22;
        for (int j = 0; j < 7; ++j) {
            float x = (float(j) / 6.0 - 0.5) * radius.x * 1.65;
            float down = -(q.y - rim);
            if (down < 0.0) continue;
            float len = 0.2 + 0.14 * hash11(k * 10.0 + float(j));
            float wave = sin(down * 30.0 - t * 2.4 + float(j)) * 0.018 * smoothstep(0.0, 0.2, down);
            float d = abs(q.x - x * (1.0 - 0.4 * beat * smoothstep(0.0, 0.2, down)) - wave);
            col += tint * wFill((d - 0.0012) * s) * smoothstep(len, 0.0, down) * 0.65;
        }
    }
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        vec2 g = uv * (18.0 + k * 14.0) + vec2(sin(time * 0.1 + k), -time * (0.09 + 0.04 * k));
        vec2 id = floor(g);
        if (hash21(id + k * 7.0) > 0.88)
            col += color1.rgb * smoothstep(0.1, 0.0, length(fract(g) - 0.25 - 0.5 * hash22(id))) * 0.32;
    }
    col *= 1.0 - 0.35 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
