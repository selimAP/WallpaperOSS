//! Hologram Terrain | A rotating holographic mountain map above a projector table. | Hologram=#4de8ff; Peaks=#ff7ad9; Room=#050a12 | Rotation:0:2.5:1; Height:0.2:1.8:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = color3.rgb * (1.3 - 0.7 * length(uv));
    float angle = time * 0.12 * param1 + (mouse.x - 0.5) * 2.5;
    vec2 base = uv - vec2(0.0, -0.27);
    float table = wOval(base, vec2(0.52, 0.15));
    col += color1.rgb * (wFill(abs(table) - 0.002) * 0.7 + wFill(abs(wOval(base, vec2(0.58, 0.17))) - 0.001) * 0.35 + exp(-max(table, 0.0) * 18.0) * 0.07);
    col += color1.rgb * exp(-abs(base.x) * 2.5) * smoothstep(0.45, 0.0, base.y) * step(0.0, base.y) * 0.07;
    // stacked contour slices from back to front
    for (int i = 0; i < 26; ++i) {
        float row = 1.0 - float(i) / 25.0 * 2.0;
        float half_ = sqrt(max(1.0 - row * row, 0.0));
        float x = uv.x / 0.47;
        if (abs(x) > half_) continue;
        vec2 world = wRot(angle) * vec2(x, row);
        float falloff = smoothstep(1.0, 0.25, length(world));
        float h = pow(fbm(world * 2.4 + 5.0), 2.0) * falloff * 0.55 * param2;
        float y = -0.27 + row * 0.13 + h;
        float d = uv.y - y;
        vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(0.09, 0.25, h));
        float front = 0.45 + 0.55 * (1.0 - (row * 0.5 + 0.5));
        col = mix(col, color3.rgb * 0.9, wFill(d) * step(-0.045, d) * 0.72);
        col += tint * (wFill(abs(d) - 0.0008) + exp(-abs(d) * 220.0) * 0.18) * front;
        float tick = smoothstep(0.012, 0.0, abs(fract(world.x * 8.0) - 0.5) * 0.06);
        col += tint * tick * wFill(abs(d) - 0.0035) * 0.4 * front;
    }
    col += color1.rgb * 0.03 * step(0.6, fract(uv.y * 130.0 - time * 3.0)) * smoothstep(0.55, 0.2, abs(uv.x));
    float scan = fract(time * 0.14);
    col += color1.rgb * smoothstep(0.012, 0.0, abs(uv.y + 0.35 - scan * 0.65)) * smoothstep(0.5, 0.3, abs(uv.x)) * 0.22;
    for (int s = -1; s <= 1; s += 2) {
        vec2 q = uv - vec2(float(s) * 0.68, 0.18);
        float d = length(q), a = atan(q.y, q.x + 0.00001) / 6.2831853 + 0.5;
        col += color1.rgb * wFill(abs(d - 0.085) - 0.002) * step(fract(a + time * 0.07 * float(s)), 0.7) * 0.6;
        col += color2.rgb * wFill(abs(d - 0.065) - 0.006) * step(a, 0.2 + 0.7 * vnoise(vec2(time * 0.3, float(s) * 4.0))) * 0.45;
    }
    color = vec4(col, 1.0);
}
