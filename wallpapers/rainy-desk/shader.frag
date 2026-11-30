//! Rainy Study Desk | A desk lamp, a plant and a mug beside a rainy window. | Lamp=#ffcf7d; Wall=#3b3552; Outside=#28557a | Rain:0:2:1; Steam:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = color2.rgb * (0.55 + 0.05 * vnoise(uv * 40.0));
    vec2 w = uv - vec2(0.02, 0.1);
    float frame = wBox(w, vec2(0.5, 0.3));
    vec3 out_ = mix(color3.rgb, color3.rgb * 0.35, smoothstep(-0.2, 0.3, w.y));
    float x = uv.x * 11.0 + (mouse.x - 0.5) * 0.4;
    float roof = -0.13 + 0.2 * hash11(floor(x));
    if (w.y < roof) {
        out_ = color3.rgb * 0.22;
        vec2 g = vec2(x * 4.0, w.y * 38.0);
        out_ += mix(color1.rgb, vec3(0.5, 0.8, 1.0), step(0.7, hash21(floor(g) + 5.0))) * step(0.86, hash21(floor(g))) * step(0.3, fract(g.x)) * step(0.3, fract(g.y)) * 0.6;
    }
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        vec2 r = w * vec2(38.0 + k * 26.0, 7.0 + k * 3.0);
        r.y += time * param1 * (0.5 + k * 0.3) * (0.4 + hash11(floor(r.x) + k)) * 4.0;
        vec2 id = floor(r);
        float on = step(1.0 - 0.22 * param1, hash21(id + k * 5.0));
        float drop = smoothstep(0.2, 0.05, length((fract(r) - vec2(0.5, 0.2)) * vec2(1.0, 2.2)));
        float trail = smoothstep(0.08, 0.0, abs(fract(r.x) - 0.5)) * smoothstep(0.2, 1.0, fract(r.y)) * 0.3;
        out_ += vec3(0.6, 0.75, 0.9) * on * (drop * 0.7 + trail * (1.0 - fract(r.y)));
    }
    col = mix(col, out_, wFill(frame));
    vec3 wood = vec3(0.3, 0.18, 0.13);
    col = mix(col, wood * 0.7, wFill(min(abs(frame) - 0.018, max(frame, min(abs(w.x), abs(w.y - 0.05)) - 0.007))));
    for (int s = -1; s <= 1; s += 2) {
        float cx = uv.x - float(s) * 0.68;
        float folds = 0.75 + 0.25 * sin(cx * 75.0 + 2.0 * sin(uv.y * 4.0));
        col = mix(col, color2.rgb * 1.05 * folds, wFill(abs(cx) - 0.12 - 0.04 * wSq(uv.y) * 3.0));
    }
    float desk = uv.y + 0.25;
    col = mix(col, wood * (0.65 + 0.2 * vnoise(vec2(uv.x * 5.0, uv.y * 90.0))), wFill(desk));
    // lamp
    vec2 head = vec2(-0.3, -0.04);
    float lamp = min(wSeg(uv, vec2(-0.5, -0.27), vec2(-0.45, -0.07)) - 0.006, wSeg(uv, vec2(-0.45, -0.07), head) - 0.006);
    lamp = min(lamp, wOval(uv - vec2(-0.5, -0.28), vec2(0.07, 0.014)));
    vec2 h = uv - head;
    float shade = max(length(h - vec2(0.0, -0.035)) - 0.065, -(h.y + 0.025));
    vec2 below = uv - head + vec2(0.0, 0.025);
    float cone = smoothstep(0.0, -0.05, below.y) * smoothstep(0.06 - below.y * 1.1, 0.0, abs(below.x - below.y * -0.25));
    col += color1.rgb * cone * 0.3 * step(-0.3, uv.y);
    col += color1.rgb * exp(-length((uv - vec2(-0.25, -0.31)) * vec2(2.4, 7.0))) * 0.55;
    col = mix(col, vec3(0.09, 0.075, 0.1), wFill(min(lamp, shade)));
    col += color1.rgb * exp(-length((h + vec2(0.0, 0.035)) * vec2(1.0, 2.5)) * 30.0) * 0.8;
    // mug and steam
    vec2 m = uv - vec2(0.04, -0.28);
    float mug = min(wBox(m, vec2(0.036, 0.038)) - 0.008, max(abs(length(m - vec2(0.05, 0.002)) - 0.022) - 0.006, 0.044 - m.x));
    col = mix(col, vec3(0.72, 0.38, 0.34) * (0.8 - m.x * 3.0), wFill(mug));
    vec2 st = m - vec2(0.0, 0.06);
    if (st.y > 0.0) {
        float curl = st.x + 0.016 * sin(st.y * 45.0 - time * 2.0) * st.y * 8.0;
        col += vec3(0.8) * smoothstep(0.026, 0.0, abs(curl)) * smoothstep(0.17, 0.02, st.y) * smoothstep(0.0, 0.03, st.y) * fbm(vec2(st.x * 50.0, st.y * 30.0 - time)) * 0.55 * param2;
    }
    // books and plant
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        col = mix(col, vec3(0.2 + 0.18 * k, 0.28, 0.42 - 0.1 * k), wFill(wBox(uv - vec2(0.28 + 0.01 * k, -0.305 + k * 0.026), vec2(0.1 - 0.008 * k, 0.01))));
    }
    vec2 pot = uv - vec2(0.55, -0.27);
    for (int i = 0; i < 9; ++i) {
        float k = float(i);
        float a = (k / 8.0 - 0.5) * 2.4 + 0.03 * sin(time * 0.8 + k);
        vec2 q = wRot(a) * (pot - vec2(0.0, 0.03));
        q.x -= q.y * q.y * 0.6 * sin(a);
        float leaf = wOval(q - vec2(0.0, 0.07 + 0.03 * hash11(k)), vec2(0.022, 0.08 + 0.025 * hash11(k + 2.0)));
        col = mix(col, vec3(0.1, 0.3, 0.2) * (0.7 + 0.6 * hash11(k + 4.0)) + color1.rgb * 0.06, wFill(leaf));
    }
    col = mix(col, vec3(0.55, 0.3, 0.22), wFill(wBox(pot, vec2(0.06 + 0.2 * pot.y, 0.045))));
    color = vec4(col, 1.0);
}
