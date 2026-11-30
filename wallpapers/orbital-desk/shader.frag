//! Orbital Desk | A wireframe planet with orbits and measuring rings. | Ice blue=#8bd3ff; Warning orange=#ff8a3d; Graphite=#0d1117 | Rotation:0:3:1; Audio sensitivity:0:2:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 m = wMouse();
    vec3 col = color3.rgb * (1.2 - 0.5 * length(uv));
    vec2 grid = abs(fract(uv * 12.0) - 0.5);
    col += color1.rgb * 0.025 * smoothstep(0.47, 0.5, max(grid.x, grid.y));
    float r = 0.25, d = length(uv);
    if (d < r) {
        vec3 n = vec3(uv / r, sqrt(1.0 - d * d / (r * r)));
        n.yz = wRot(0.35 - m.y * 0.6) * n.yz;
        n.xz = wRot(time * 0.12 * param1 + m.x) * n.xz;
        float lat = asin(clamp(n.y, -1.0, 1.0)), lon = atan(n.x, n.z);
        float lines = max(smoothstep(0.93, 1.0, cos(lat * 18.0)), smoothstep(0.96, 1.0, cos(lon * 18.0)));
        float land = step(0.55, fbm(vec2(lon * 1.8, lat * 3.0) + 4.0));
        col = mix(col, color1.rgb * 0.08, 0.8) + color1.rgb * (lines * 0.45 + land * 0.16 * step(0.35, hash21(floor(vec2(lon, lat) * 40.0))));
    }
    col += color1.rgb * (wFill(abs(d - r) - 0.0015) + exp(-abs(d - r) * 40.0) * 0.18);
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        vec2 q = wRot(k * 1.15 - 0.6) * uv;
        vec2 radius = vec2(0.37 + 0.07 * k, 0.09 + 0.03 * k);
        float ring = abs(wOval(q, radius));
        float hidden = step(0.0, q.y) * wFill(d - r);
        col += color1.rgb * wFill(ring - 0.0008) * 0.45 * (1.0 - hidden);
        float a = time * (0.5 - 0.12 * k) * param1 + k * 2.0;
        vec2 sat = q - radius * vec2(cos(a), sin(a));
        float visible = 1.0 - step(0.0, sin(a)) * wFill(d - r);
        col += color2.rgb * (wFill(wBox(wRot(0.785) * sat, vec2(0.006))) + exp(-length(sat) * 70.0) * 0.45) * visible;
    }
    float angle = atan(uv.y, uv.x);
    float turn = fract(angle / 6.2831853 + 0.5);
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        float radius = 0.31 + k * 0.025;
        float segment = fract(turn * (3.0 + k * 4.0) + time * 0.04 * (k * 2.0 - 1.0) * param1);
        float level = audioBand(int(turn * 16.0)) * param2;
        col += (i == 0 ? color2.rgb : color1.rgb) * wFill(abs(d - radius) - 0.0025 - level * 0.008) * step(segment, 0.55) * 0.55;
    }
    float tick = step(0.9, fract(turn * 120.0)) * wFill(abs(d - 0.455) - 0.007 - 0.006 * step(0.9, fract(turn * 12.0)));
    col += color1.rgb * tick * 0.4;
    for (int s = 0; s < 2; ++s) {
        vec2 q = vec2(abs(uv.x) - 0.7, uv.y);
        if (uv.x * (float(s) * 2.0 - 1.0) < 0.0) continue;
        float row = floor((q.y + 0.2) / 0.035);
        if (row >= 0.0 && row < 12.0) {
            float value = 0.3 + 0.7 * vnoise(vec2(time * 0.6, row + float(s) * 20.0));
            float bar = wBox(q - vec2(-0.08 + 0.08 * value, -0.183 + row * 0.035), vec2(0.08 * value, 0.006));
            col += (value > 0.78 ? color2.rgb : color1.rgb) * wFill(bar) * step(0.2, fract(q.x * 80.0)) * 0.55;
        }
    }
    color = vec4(col, 1.0);
}
