//! Crystal Cave | Glowing crystals growing in a dark cavern. | Crystals=#7a6bff; Crystal light=#4df0e0; Rock=#0d0a18 | Glow:0:2:1; Sparkle:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float par = mouse.x - 0.5;
    vec3 col = color3.rgb * (0.8 + 1.4 * fbm(uv * 3.5));
    col += mix(color1.rgb, color2.rgb, 0.4) * 0.45 * exp(-length((uv - vec2(0.0, -0.08)) * vec2(0.8, 1.4)) * 2.6) * param1;
    for (int i = 0; i < 27; ++i) {
        float k = float(i);
        bool ceiling = i >= 19;
        float h = hash11(k * 1.7 + 2.0);
        float group = mod(k, 5.0);
        float x = (group - 2.0) * 0.38 + (hash11(k + 3.0) - 0.5) * 0.24 + par * 0.03 * (0.5 + h);
        vec2 base = vec2(x, ceiling ? 0.5 : -0.43 + 0.06 * hash11(k + 9.0));
        float len = (ceiling ? 0.1 : 0.15) + 0.3 * h * h + (group == 0.0 || group == 4.0 ? 0.12 : 0.0);
        float lean = (hash11(k + 5.0) - 0.5) * 1.4 + (ceiling ? 3.14159 : 0.0);
        vec2 q = wRot(-lean) * (uv - base);
        float width = len * (0.11 + 0.09 * hash11(k + 6.0));
        float tip = q.y - len + abs(q.x) * 1.5;
        float d = max(max(abs(q.x) - width * (1.0 - 0.15 * q.y / len), tip), -q.y - 0.02);
        vec3 tint = mix(color1.rgb, color2.rgb, hash11(k + 12.0));
        float breathe = 0.8 + 0.2 * sin(time * 0.7 + k * 1.3);
        col += tint * exp(-max(d, 0.0) * 34.0) * 0.1 * breathe * param1 * step(0.0, d);
        float facet = q.x < -width * 0.3 ? 0.42 : q.x < width * 0.35 ? 0.9 : 0.62;
        float along = clamp(q.y / len, 0.0, 1.0);
        vec3 glass = tint * facet * (0.25 + 0.85 * along) * breathe;
        glass += tint * 0.25 * smoothstep(0.75, 1.0, vnoise(vec2(q.x * 60.0, q.y * 14.0 + k)));
        col = mix(col, glass, wFill(d) * 0.93);
        float edge = min(abs(q.x + width * 0.3), abs(q.x - width * 0.35));
        col += vec3(0.7, 0.9, 1.0) * wFill(max(min(edge, abs(d)) - 0.0007, d)) * 0.3;
    }
    float floor_ = -0.4 + 0.05 * wRidge(uv.x * 5.0, 3.0);
    col = mix(col, color3.rgb * (0.5 + 0.8 * fbm(uv * 14.0)), wFill(uv.y - floor_));
    float roof = 0.45 - 0.08 * wRidge(uv.x * 4.0, 11.0) - 0.16 * smoothstep(0.35, 0.9, abs(uv.x));
    col = mix(col, color3.rgb * (0.4 + 0.7 * fbm(uv * 11.0 + 5.0)), wFill(roof - uv.y));
    for (int i = 0; i < 30; ++i) {
        float k = float(i);
        if (k > 15.0 * param2) break;
        float t = time * 0.12 + k;
        vec2 c = vec2((hash11(k) - 0.5) * 1.6 + 0.06 * sin(t), fract(hash11(k + 2.0) + time * 0.012) * 0.8 - 0.4);
        float tw = pow(0.5 + 0.5 * sin(time * 1.5 + k * 4.0), 3.0);
        col += color2.rgb * exp(-length(uv - c) * 220.0) * tw;
    }
    color = vec4(col, 1.0);
}
