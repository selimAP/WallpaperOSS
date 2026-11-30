//! Equalizer City | A night skyline whose towers rise with your music. | Low=#2de2ff; High=#ff3ea5; Night=#090a18 | Audio sensitivity:0.2:2:1; Glow:0:2:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float aspect = resolution.x / resolution.y;
    float horizon = -0.18;
    bool water = uv.y < horizon;
    vec2 p = uv;
    if (water) {
        p.y = 2.0 * horizon - uv.y;
        p.x += 0.008 * sin(uv.y * 150.0 - time * 2.0) * smoothstep(horizon, -0.5, uv.y);
    }
    float bass = (audioBand(0) + audioBand(1)) * 0.5 * param1;
    vec3 col = mix(color3.rgb * 1.5 + color2.rgb * 0.18, color3.rgb * 0.45, smoothstep(horizon, 0.4, p.y)) + wStars(p, 40.0, 0.09);
    vec2 moon = vec2(0.45, 0.28);
    col += mix(color1.rgb, vec3(1.0), 0.6) * (wFill(length(p - moon) - 0.045 - bass * 0.008) + exp(-length(p - moon) * 11.0) * (0.15 + bass * 0.3));
    float back = floor(p.x * 31.0);
    if (p.y < horizon + 0.04 + 0.17 * hash11(back + 50.0))
        col = color3.rgb * 0.9 + color2.rgb * 0.06;
    float count = 32.0;
    float x = (p.x / aspect + 0.5) * count;
    float id = floor(x);
    float side = abs((id + 0.5) / count - 0.5) * 2.0;
    float level = audioBand(int(clamp(side * 15.99, 0.0, 15.0))) * param1;
    float top = horizon + 0.05 + 0.05 * hash11(id) + level * 0.34;
    float f = fract(x);
    float tower = max(abs(f - 0.5) - 0.4, (p.y - top) * count / aspect);
    float inside = smoothstep(0.02, -0.02, tower);
    vec3 tint = mix(color1.rgb, color2.rgb, side);
    vec3 face = color3.rgb * 0.6 + tint * 0.05;
    vec2 w = vec2(f * 4.0, (p.y - horizon) * 55.0);
    float pane = step(0.25, fract(w.x)) * step(0.4, fract(w.y)) * step(0.12, f) * step(f, 0.88);
    float on = step(0.62, hash21(floor(w) + id * 7.0));
    face += tint * pane * (on * 0.55 + step(top - 0.05, p.y) * 0.3);
    col = mix(col, face, inside);
    col = mix(col, tint * 1.15, inside * smoothstep(0.008, 0.0, top - p.y));
    col += tint * exp(-abs(p.y - top) * 55.0) * smoothstep(0.55, 0.3, abs(f - 0.5)) * (0.12 + level * 0.4) * param2;
    float cap = top + 0.025 + level * 0.04;
    col += tint * wFill(max(abs(p.y - cap) - 0.0025, (abs(f - 0.5) - 0.38) * aspect / count)) * 0.8;
    if (water) col = col * 0.5 + color1.rgb * 0.025;
    col += mix(color1.rgb, color2.rgb, abs(uv.x) / aspect * 2.0) * exp(-abs(uv.y - horizon) * 120.0) * 0.6;
    color = vec4(col, 1.0);
}
