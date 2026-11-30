//! Slow Horizon | A circle and soft colour fields suggesting a horizon. | Terracotta=#d9775f; Cream=#f1e9da; Grey blue=#6e7f91 | Speed:0:3:1; Sun size:0.4:1.8:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float t = time * 0.03 * param1;
    vec3 col = mix(color2.rgb, mix(color3.rgb, color2.rgb, 0.35 + 0.3 * sin(t)), smoothstep(-0.1, 0.55, uv.y));
    vec2 sun = vec2(0.12 * sin(t * 0.7) + (mouse.x - 0.5) * 0.02, 0.03 + 0.05 * sin(t));
    float r = 0.17 * param2;
    col = mix(col, mix(color1.rgb, color2.rgb, smoothstep(r, -r, uv.y - sun.y) * 0.35), wFill(length(uv - sun) - r));
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        float h = -0.05 - k * 0.1 + 0.028 * sin(uv.x * (2.2 + k * 0.7) + t * (1.0 + k * 0.3) + k * 2.3);
        vec3 base = mix(mix(color3.rgb, color1.rgb, 0.25 + 0.2 * k), color3.rgb * 0.62, k / 4.0);
        vec3 band = mix(base, color2.rgb, smoothstep(0.0, 0.16, h - uv.y) * 0.22);
        col *= 1.0 - 0.1 * smoothstep(0.04, 0.0, uv.y - h) * step(h, uv.y);
        col = mix(col, band, wFill(uv.y - h));
    }
    col += (hash21(fragCoord) - 0.5) * 0.03;
    color = vec4(col, 1.0);
}
