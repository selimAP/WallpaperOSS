//! Light Speed | Stars stretching into streaks on the way through deep space. | Streaks=#8fb8ff; Core=#ffffff; Void=#050716 | Warp speed:0:2.5:1; Density:0:2:0.75
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord) - wMouse() * 0.18;
    float r = length(uv) + 0.0001;
    float a = atan(uv.y, uv.x + 0.00001) / 6.2831853 + 0.5;
    vec3 col = color3.rgb + color1.rgb * 0.1 * fbm(vec2(cos(a * 6.2831853), sin(a * 6.2831853)) * 2.0 + vec2(time * 0.05, r * 2.0));
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float count = 90.0 + k * 80.0;
        float slice = floor(a * count);
        float h = hash11(slice + k * 331.0);
        if (h > 0.55 * param2) continue;
        float z = fract(log(r) * (0.35 + 0.15 * k) - time * (0.22 + 0.4 * h) * param1 + h * 9.0);
        float streak = smoothstep(0.25, 0.92, z) * smoothstep(1.0, 0.96, z);
        float thin = smoothstep(0.5, 0.05, abs(fract(a * count) - 0.5));
        vec3 tint = mix(color1.rgb, vec3(0.85, 0.6, 1.0), step(0.75, hash11(slice * 3.0 + k)));
        col += mix(tint, color2.rgb, smoothstep(0.75, 0.95, z)) * streak * thin * smoothstep(0.03, 0.35, r) * (0.7 - k * 0.18);
    }
    col += color1.rgb * exp(-r * 7.0) * 0.55 + color2.rgb * exp(-r * 26.0) * 0.8;
    col *= 1.0 - 0.2 * smoothstep(0.5, 1.1, r);
    color = vec4(col, 1.0);
}
