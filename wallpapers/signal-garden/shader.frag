//! Signal Garden | A rooftop garden of glowing fibre plants that react to music. | Leaves=#b6ff4d; Pulses=#00c2a8; Night=#07131a | Sway:0:2:1; Audio sensitivity:0:2:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float aspect = resolution.x / resolution.y;
    vec3 col = mix(color3.rgb * 1.8, color3.rgb * 0.5, smoothstep(-0.2, 0.45, uv.y)) + wStars(uv, 45.0, 0.07);
    float x = uv.x * 14.0;
    float top = -0.22 + 0.16 * hash11(floor(x));
    if (uv.y < top) {
        col = color3.rgb * 0.8;
        col += color2.rgb * 0.25 * step(0.82, hash21(floor(uv * vec2(70.0, 55.0)))) * step(0.4, fract(uv.x * 70.0));
    }
    for (int i = 0; i < 30; ++i) {
        float k = float(i);
        float h = hash11(k * 3.7 + 1.0);
        float bx = (k / 29.0 - 0.5) * aspect + (h - 0.5) * 0.05;
        float len = 0.18 + 0.45 * hash11(k + 9.0);
        float t = clamp((uv.y + 0.47) / len, 0.0, 1.0);
        if (abs(uv.x - bx) > 0.2 || uv.y > -0.47 + len + 0.05) continue;
        float bend = (h - 0.5) * 0.22 + 0.03 * sin(time * 0.8 + k) * param1 + (mouse.x - 0.5) * 0.06;
        float sx = bx + bend * t * t;
        float d = length(vec2(uv.x - sx, max(uv.y - (-0.47 + len), 0.0)));
        float level = audioBand(int(mod(k, 16.0))) * param2;
        float pulse = pow(0.5 + 0.5 * sin(t * 9.0 - time * 2.4 + k * 1.9), 8.0);
        vec3 tint = mix(color2.rgb, color1.rgb, t);
        col += tint * smoothstep(0.0035 * (1.2 - t), 0.0, d) * (0.4 + pulse * 0.8 + level);
        col += color2.rgb * exp(-d * 160.0) * pulse * 0.35;
        vec2 tip = uv - vec2(bx + bend, -0.47 + len);
        col += color1.rgb * (wFill(length(tip) - 0.005 - level * 0.006) + exp(-length(tip) * 55.0) * (0.2 + level * 0.5));
    }
    col = mix(col, color3.rgb * 0.35, wFill(uv.y + 0.45));
    col += color2.rgb * smoothstep(0.004, 0.0, abs(uv.y + 0.45)) * 0.6;
    color = vec4(col, 1.0);
}
