//! Silk Ribbons | Translucent ribbons of colour flowing across a dark background. | Ribbon one=#ff6a88; Ribbon two=#6a8dff; Ribbon three=#52f2c6; Background=#0c0a16 | Flow:0:2.5:1; Width:0.3:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float t = time * 0.16 * param1;
    vec3 col = color4.rgb * (1.25 - 0.5 * length(uv));
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        float x = uv.x + (mouse.x - 0.5) * 0.04 * k;
        float center = 0.17 * sin(x * (1.7 + 0.23 * k) + t * (1.0 + 0.11 * k) + k * 1.3)
                     + 0.08 * sin(x * (3.9 - 0.2 * k) - t * 1.4 + k * 2.9)
                     + (k - 3.0) * 0.045 + (mouse.y - 0.5) * 0.1 * exp(-wSq(x - wMouse().x) * 6.0);
        float twist = sin(x * (2.3 + 0.17 * k) - t * 0.9 + k * 4.0);
        float width = (0.012 + 0.07 * abs(twist)) * param2;
        float d = uv.y - center;
        float across = d / width;
        float body = smoothstep(1.0, 0.86, abs(across));
        vec3 tint = mod(k, 3.0) < 0.5 ? color1.rgb : mod(k, 3.0) < 1.5 ? color2.rgb : color3.rgb;
        float sheen = pow(0.5 + 0.5 * cos(across * 3.1 + twist * 2.5), 3.0);
        float threads = 0.9 + 0.1 * sin(across * 38.0 + x * 5.0);
        vec3 silk = tint * (0.35 + 0.8 * sheen) * threads * (twist > 0.0 ? 1.0 : 0.65);
        col = mix(col, silk, body * 0.55);
        col += tint * smoothstep(wPx * 2.0, 0.0, abs(abs(d) - width)) * 0.35;
        col += tint * exp(-abs(d) * 18.0) * 0.045;
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
