//! Night Bakery | The only lit window on a snowy street. | Warm light=#ffd58a; Brick=#a65a3a; Winter night=#2e4a6b | Snow:0:2:1; Oven glow:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color3.rgb * 0.55, color3.rgb * 0.2, smoothstep(0.1, 0.5, uv.y)) + wStars(uv, 40.0, 0.06) * step(0.33, uv.y);
    // house front with bricks
    float house = wBox(uv - vec2(0.0, -0.08), vec2(0.5, 0.4));
    vec2 br = vec2(uv.x * 22.0 + 0.5 * mod(floor(uv.y * 48.0), 2.0), uv.y * 48.0);
    vec3 brick = color2.rgb * (0.25 + 0.14 * hash21(floor(br))) * (1.0 - 0.45 * step(0.42, max(abs(fract(br.x) - 0.5) * 0.88, abs(fract(br.y) - 0.5))));
    col = mix(col, brick, wFill(house));
    col = mix(col, vec3(0.75, 0.82, 0.92), wFill(wBox(uv - vec2(0.0, 0.322 + 0.012 * vnoise(vec2(uv.x * 20.0, 1.0))), vec2(0.52, 0.016)) - 0.006));
    // shop window
    vec2 w = uv - vec2(-0.1, -0.09);
    float pane = wBox(w, vec2(0.27, 0.17));
    float flicker = 1.0 + 0.08 * vnoise(vec2(time * 4.0, 0.0)) * param2;
    vec3 inside = color1.rgb * (0.6 - 0.5 * w.y) * flicker;
    for (int s = 0; s < 2; ++s) {
        float sy = 0.07 - float(s) * 0.1;
        inside = mix(inside, color2.rgb * 0.35, wFill(wBox(w - vec2(-0.07, sy), vec2(0.17, 0.006))));
        for (int i = 0; i < 5; ++i) {
            vec2 l = w - vec2(-0.2 + float(i) * 0.065, sy + 0.022);
            float loaf = wOval(l, vec2(0.026, 0.017 + 0.007 * hash11(float(i + s * 7))));
            inside = mix(inside, color2.rgb * 0.75 + color1.rgb * 0.25 * smoothstep(-0.01, 0.02, l.y), wFill(loaf));
        }
    }
    vec2 o = w - vec2(0.17, -0.05);
    float oven = wBox(o, vec2(0.06, 0.055)) - 0.015;
    inside = mix(inside, vec3(0.12, 0.07, 0.06), wFill(oven));
    float fire = wBox(o, vec2(0.04, 0.03)) - 0.008;
    inside = mix(inside, vec3(1.0, 0.45, 0.1) * (0.8 + 0.6 * fbm(o * 40.0 + vec2(0.0, -time * 2.0))), wFill(fire));
    inside += vec3(1.0, 0.5, 0.15) * exp(-max(fire, 0.0) * 30.0) * 0.2 * param2 * flicker;
    float fog = smoothstep(0.02, 0.2, -pane - 0.0) ;
    inside = mix(vec3(0.85, 0.82, 0.75) * 0.8, inside, clamp(fog * 3.0 + 0.45 * fbm(w * 11.0), 0.0, 1.0));
    col = mix(col, inside, wFill(pane));
    col = mix(col, color2.rgb * 0.2, wFill(abs(pane) - 0.008));
    col = mix(col, color2.rgb * 0.2, wFill(max(pane, abs(w.x - 0.06) - 0.004)));
    // door and awning
    vec2 dr = uv - vec2(0.31, -0.13);
    col = mix(col, color3.rgb * 0.25, wFill(wBox(dr, vec2(0.075, 0.21))));
    col = mix(col, color1.rgb * 0.55, wFill(length(dr - vec2(0.0, 0.11)) - 0.035));
    vec2 aw = uv - vec2(-0.1, 0.115);
    float awning = max(wBox(aw, vec2(0.31, 0.032)), aw.y - 0.032 + abs(aw.x) * 0.02);
    awning = min(awning, max(length(vec2(fract(aw.x * 16.0) - 0.5, (aw.y + 0.032) * 16.0)) / 16.0 - 0.03, aw.y + 0.03 + 0.0));
    awning = max(awning, abs(aw.x) - 0.31);
    col = mix(col, mod(floor(aw.x * 16.0), 2.0) < 0.5 ? color2.rgb * 0.8 : vec3(0.8, 0.74, 0.66), wFill(awning));
    // snowy street with window light
    float ground = uv.y + 0.34 - 0.012 * vnoise(vec2(uv.x * 6.0, 3.0));
    vec3 snow = color3.rgb * 1.05 + color1.rgb * 0.5 * exp(-length((uv - vec2(-0.1, -0.38)) * vec2(2.0, 7.0))) * flicker;
    col = mix(col, snow, wFill(ground));
    col += color1.rgb * exp(-max(pane, 0.0) * 12.0) * 0.14 * step(0.0, pane);
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        vec2 g = uv * (26.0 - k * 5.5);
        g.y += time * (0.5 + k * 0.2);
        g.x += sin(g.y * 0.5 + time * 0.4 + k) * 0.5;
        vec2 id = floor(g);
        if (hash21(id + k * 13.0) < 0.2 * param1)
            col = mix(col, vec3(0.92, 0.95, 1.0), smoothstep(0.13, 0.02, length(fract(g) - 0.3 - 0.4 * hash22(id))) * 0.85);
    }
    color = vec4(col, 1.0);
}
