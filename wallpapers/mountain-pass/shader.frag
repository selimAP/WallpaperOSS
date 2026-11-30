//! Mountain Pass 3 AM | Headlights climbing a foggy serpentine road. | Headlights=#ddebff; Pine green=#12332b; Slate=#1c2330 | Speed:0.2:2.5:1; Fog:0:2:1
float roadX(float y) { return 0.42 * sin(y * 9.0 + 0.6) * (0.55 + 0.45 * (0.5 - y)); }
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord) + (mouse - 0.5) * 0.02;
    float terrain = fbm(uv * 5.0);
    vec3 col = mix(color3.rgb * 0.45, color2.rgb * 0.7, terrain);
    // conifers seen from above
    for (int i = 0; i < 2; ++i) {
        float s = 17.0 + float(i) * 12.0;
        vec2 g = uv * s + float(i) * 7.3, id = floor(g);
        vec2 q = fract(g) - 0.25 - 0.5 * hash22(id);
        float spikes = 0.34 + 0.07 * sin(atan(q.y, q.x + 0.0001) * 9.0 + hash21(id) * 20.0);
        if (hash21(id + 2.0) > 0.25 && abs(uv.x - roadX(uv.y)) > 0.075)
            col = mix(col, color2.rgb * (0.35 + 1.0 * clamp(0.5 - q.x + q.y, 0.0, 1.0)), smoothstep(spikes, spikes - 0.12, length(q)));
    }
    float dist = abs(uv.x - roadX(uv.y)) / sqrt(1.0 + wSq((roadX(uv.y + 0.004) - roadX(uv.y)) / 0.004));
    col = mix(col, color3.rgb * 0.85, wFill(dist - 0.032));
    col = mix(col, color1.rgb * 0.35, wFill(abs(dist - 0.028) - 0.0012));
    col = mix(col, vec3(0.6, 0.5, 0.2), wFill(dist - 0.0013) * step(0.5, fract(uv.y * 38.0)));
    for (int i = 0; i < 2; ++i) {
        float dir = i == 0 ? 1.0 : -1.0;
        float y = dir * (fract(time * 0.045 * param1 + float(i) * 0.47) * 1.4 - 0.7);
        vec2 pos = vec2(roadX(y), y);
        vec2 ahead = normalize(vec2(roadX(y + 0.02 * dir) - pos.x, 0.02 * dir));
        vec2 q = uv - pos;
        float along = dot(q, ahead), across = dot(q, vec2(-ahead.y, ahead.x));
        float beam = smoothstep(0.0, 0.03, along) * exp(-along * 7.0) * smoothstep(0.02 + along * 0.55, 0.0, abs(across));
        col += color1.rgb * beam * 0.85;
        col += color1.rgb * wFill(length(vec2(along - 0.012, abs(across) - 0.01)) - 0.004);
        col += vec3(1.0, 0.1, 0.06) * wFill(length(vec2(along + 0.016, abs(across) - 0.01)) - 0.0035);
        for (int t = 1; t < 8; ++t) {
            float ty = y - dir * float(t) * 0.016;
            col += vec3(0.8, 0.08, 0.05) * exp(-length(uv - vec2(roadX(ty), ty)) * 130.0) * (0.35 - float(t) * 0.04);
        }
    }
    float fog = fbm(uv * 2.3 + vec2(time * 0.025, -time * 0.008));
    col = mix(col, color3.rgb * 1.7 + color1.rgb * 0.06, smoothstep(0.42, 0.85, fog) * 0.55 * param2);
    color = vec4(col, 1.0);
}
