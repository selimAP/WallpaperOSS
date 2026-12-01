//! Data Waves | A landscape of glowing points rolling in slow waves. | Near=#35c8ff; Far=#8b4dff; Background=#04060f | Wave height:0:2:1; Speed:0:2.5:1 | audio
// height of the field at a point of the ground
float surface(float x, float k, float t) {
    return 0.1 * sin(x * 3.1 + t * 0.55 + k * 0.33) + 0.07 * sin(x * 6.1 - t * 0.7 + k * 0.57)
           + 0.045 * sin(x * 1.7 - t * 0.4 - k * 0.21);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = color3.rgb + color2.rgb * 0.18 * exp(-abs(uv.y - 0.12) * 6.0);
    col += wStars(uv, 45.0, 0.06) * step(0.14, uv.y) * 0.6;
    float t = time * param2;
    // a few slow, wide bands of the music; single notes would make the points jitter
    float music = 1.0 + 0.1 * (audioBand(1) + audioBand(3) + audioBand(6) + audioBand(9));
    float px = 1.0 / resolution.y;
    for (int i = 24; i >= 1; --i) {
        float k = float(i);
        float z = 0.55 + k * 0.17;
        float shift = (mouse.x - 0.5) * 0.12 / z;
        float x = (uv.x - shift) * z * 20.0;
        float far = k / 24.0;
        float radius = 0.0058 / z + 0.0006;
        // small points are drawn one pixel wide and dimmer instead, which keeps them from crawling
        float shown = max(radius, 1.15 * px);
        float strength = min(1.0, wSq(radius / shown) + 0.25);
        // the point of this row nearest to the pixel, and its neighbours so that no glow is cut off
        for (int j = -1; j <= 1; ++j) {
            float cell = floor(x + 0.5) + float(j);
            float wx = cell / 20.0;
            float h = surface(wx, k, t) * param1 * music;
            vec2 d = uv - vec2(wx / z + shift, 0.13 - (0.42 - h) / z);
            float dist = length(d);
            if (dist > shown * 6.0)
                continue;
            vec3 tint = mix(color1.rgb, color2.rgb, far) + vec3(0.45) * smoothstep(0.07, 0.19, h);
            float dot_ = 1.0 - smoothstep(shown - px, shown + px, dist);
            float glow = exp(-dist / shown * 1.25) * 0.2 * (1.0 - smoothstep(shown * 3.0, shown * 6.0, dist));
            col += tint * (dot_ * strength + glow) * (1.12 - far);
        }
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    col += (hash21(fragCoord) - 0.5) / 255.0;
    color = vec4(col, 1.0);
}
