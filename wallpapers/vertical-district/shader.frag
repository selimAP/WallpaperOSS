//! Vertical District | Looking into a neon canyon with bridges and delivery drones. | Magenta=#ff2a8a; Cyan=#21e6ff; Deep violet=#160b2e | Drone traffic:0:2:1; Windows:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color3.rgb * 1.6 + color1.rgb * 0.18, color3.rgb * 0.5, smoothstep(0.0, 0.7, length(uv)));
    for (int i = 4; i >= 1; --i) {
        float k = float(i);
        vec2 p = uv + (mouse - 0.5) * 0.09 / k;
        float open = 0.06 + 0.17 * (5.0 - k) * 0.9;
        float row = floor(p.y * (3.0 + k * 1.5) + k * 7.0);
        float edge = open + 0.09 * hash11(row + k * 31.0 + step(0.0, p.x) * 11.0);
        float near = (5.0 - k) / 4.0;
        if (abs(p.x) > edge) {
            vec3 wall = mix(color3.rgb * 1.25 + color2.rgb * 0.07, color3.rgb * 0.25, near);
            vec2 w = p * vec2(22.0 + k * 9.0, 34.0 + k * 13.0);
            float h = hash21(floor(w) + k * 51.0);
            float pane = step(0.3, fract(w.x)) * step(0.45, fract(w.y));
            if (h > 1.0 - 0.16 * param2) {
                float tw = step(0.03, fract(h * 37.0 + floor(time * 0.5) * 0.13));
                wall += mix(color2.rgb, mix(color1.rgb, vec3(1.0, 0.7, 0.4), step(0.6, fract(h * 7.0))), step(0.4, fract(h * 3.0))) * pane * tw * (0.35 + 0.4 * near);
            }
            float strip = smoothstep(0.006, 0.0, abs(abs(p.x) - edge - 0.012));
            wall += (hash11(row * 3.0 + k) > 0.5 ? color1.rgb : color2.rgb) * strip * step(0.55, hash11(row + k * 5.0));
            col = wall;
        }
        float by = -0.34 + k * 0.17 + 0.05 * sin(k * 5.0);
        float bridge = wBox(p - vec2(0.0, by + 0.012 * cos(p.x * 4.0)), vec2(edge + 0.01, 0.008 * (1.0 + near)));
        col = mix(col, color3.rgb * (0.9 - 0.65 * near), wFill(bridge));
        col += (mod(k, 2.0) < 0.5 ? color1.rgb : color2.rgb) * smoothstep(0.004, 0.0, abs(p.y - by - 0.012 * cos(p.x * 4.0) + 0.011 * (1.0 + near))) * step(abs(p.x), edge) * 0.7;
        for (int j = 0; j < 3; ++j) {
            float seed = k * 10.0 + float(j);
            if (hash11(seed) > 0.5 * param1) continue;
            float x = fract(hash11(seed + 1.0) + time * (0.025 + 0.03 * hash11(seed + 2.0)) * (mod(k + float(j), 2.0) < 0.5 ? 1.0 : -1.0)) * 1.4 - 0.7;
            vec2 d = p - vec2(x * edge * 1.5, by + 0.065 + 0.008 * sin(time * 3.0 + seed));
            if (abs(d.x) < edge) {
                col = mix(col, vec3(0.01), wFill(wBox(d, vec2(0.014, 0.004) * (0.6 + near))));
                col += color2.rgb * exp(-length(d) * 140.0) * 0.8 + color1.rgb * exp(-length(d - vec2(0.018, 0.0)) * 220.0) * step(0.5, fract(time * 1.5 + seed));
            }
        }
        col = mix(col, color1.rgb * 0.35 + color3.rgb, 0.05 * k * smoothstep(0.2, -0.5, p.y));
    }
    color = vec4(col, 1.0);
}
