//! Data Waves | A landscape of glowing points rolling in slow waves. | Near=#35c8ff; Far=#8b4dff; Background=#04060f | Wave height:0:2:1; Speed:0:2.5:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = color3.rgb + color2.rgb * 0.18 * exp(-abs(uv.y - 0.12) * 6.0);
    col += wStars(uv, 45.0, 0.06) * step(0.14, uv.y) * 0.6;
    float t = time * param2;
    for (int i = 24; i >= 1; --i) {
        float k = float(i);
        float z = 0.55 + k * 0.17;
        float x = (uv.x - (mouse.x - 0.5) * 0.12 / z) * z * 20.0;
        float cell = floor(x + 0.5);
        float wx = cell / 20.0;
        float level = audioBand(int(mod(abs(cell), 16.0))) * 0.16;
        float h = (0.1 * sin(wx * 3.1 + t * 0.7 + k * 0.33) + 0.07 * sin(wx * 6.7 - t * 0.9 + k * 0.61) + 0.16 * (vnoise(vec2(wx * 1.7, k * 0.2 - t * 0.35)) - 0.5) + level) * param1;
        float y = 0.13 - (0.42 - h) / z;
        vec2 d = uv - vec2((cell / 20.0) / z + (mouse.x - 0.5) * 0.12 / z, y);
        float size = 0.0065 / z + 0.0006;
        float dist = length(d);
        float far = k / 24.0;
        vec3 tint = mix(color1.rgb, color2.rgb, far) + vec3(0.5) * smoothstep(0.08, 0.2, h);
        col += tint * (smoothstep(size, size * 0.3, dist) + exp(-dist / size * 1.3) * 0.18) * (1.15 - far);
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
