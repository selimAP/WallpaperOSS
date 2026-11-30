//! Sound Horizon | Mirrored capsules of light that follow the shape of your music. | Centre=#ffc46b; Edges=#8a5cff; Background=#0d0b17 | Audio sensitivity:0.2:2:1; Motion:0:2.5:1 | audio
float smoothBand(float x) {
    x = clamp(x, 0.0, 1.0) * 15.0;
    int i = int(floor(x));
    return mix(audioBand(i), audioBand(i + 1), smoothstep(0.0, 1.0, fract(x)));
}
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float aspect = resolution.x / resolution.y;
    float t = time * param2;
    float side = abs(uv.x) / aspect * 2.0;
    vec3 col = color3.rgb * (1.2 - 0.5 * length(uv));
    col += mix(color1.rgb, color2.rgb, side) * 0.13 * exp(-abs(uv.y) * 5.0) * (0.6 + smoothBand(side));
    float spacing = 0.034;
    float index = floor(uv.x / spacing);
    float centre = (index + 0.5) * spacing;
    float s = abs(centre) / aspect * 2.0;
    float level = smoothBand(s) * param1;
    float idle = 0.012 + 0.018 * vnoise(vec2(index * 0.37, t * 0.8));
    float len = (idle + level * 0.22) * (1.0 - 0.55 * s * s);
    float lift = 0.025 * sin(centre * 4.0 + t * 0.6) * (1.0 + (mouse.y - 0.5));
    vec2 q = vec2(uv.x - centre, uv.y - lift);
    float d = length(vec2(q.x, max(abs(q.y) - len, 0.0))) - spacing * 0.3;
    vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(0.0, 0.85, s));
    float body = 1.0 - 0.45 * clamp(abs(q.y) / (len + spacing * 0.3), 0.0, 1.0);
    col = mix(col, tint * (0.55 + 0.65 * body), wFill(d));
    col += tint * exp(-max(d, 0.0) * 75.0) * 0.16 * step(0.0, d);
    // two quiet lines drifting around the capsules
    for (int i = 0; i < 2; ++i) {
        float k = float(i) * 2.0 - 1.0;
        float y = lift + k * (0.17 + 0.06 * sin(uv.x * 3.0 + t * 0.5 * k) + smoothBand(side) * 0.1) * (1.0 - 0.4 * side);
        col += tint * smoothstep(wPx * 1.6, 0.0, abs(uv.y - y)) * 0.4;
    }
    color = vec4(col, 1.0);
}
