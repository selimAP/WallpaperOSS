//! Hidden Constellations | Move your cursor to reveal invented constellations in the dark. | Lantern=#9fb8ff; Constellations=#ffd98a; Night=#05070f | Light radius:0.4:2:1; Star amount:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 m = wMouse();
    float d = length(uv - m);
    float light = exp(-d * d * 14.0 / (param1 * param1));
    vec3 col = color3.rgb * (1.0 + 0.4 * fbm(uv * 2.0));
    col += color1.rgb * pow(fbm(wRot(0.6) * uv * vec2(2.0, 6.0) + 3.0), 3.0) * (0.15 + light * 0.9);
    col += (wStars(uv, 28.0, 0.1 * param2) + wStars(uv, 60.0, 0.09 * param2) * 0.6) * (0.5 + light * 1.4);
    // each large cell holds one constellation made of five stars
    for (int i = 0; i < 8; ++i) {
        float k = float(i);
        vec2 center = vec2((mod(k, 4.0) - 1.5) * 0.43, (floor(k / 4.0) - 0.5) * 0.43) + (hash22(vec2(k, 9.0)) - 0.5) * 0.08;
        if (length(uv - center) > 0.3) continue;
        vec2 previous = vec2(0.0);
        float reveal = exp(-pow(length(center - m) / (0.28 * param1), 4.0));
        // one constellation is always faintly visible
        reveal = max(reveal, smoothstep(0.7, 1.0, sin(time * 0.17 + k * 0.785)) * 0.45);
        for (int s = 0; s < 6; ++s) {
            float j = float(s);
            vec2 star = center + vec2((j - 2.5) * 0.055, 0.0) + (hash22(vec2(k * 7.0 + j, 4.0)) - 0.5) * vec2(0.08, 0.24);
            float sd = length(uv - star);
            float tw = 0.8 + 0.2 * sin(time * 2.0 + j + k * 3.0);
            col += color2.rgb * (wFill(sd - 0.0045) + exp(-sd * 90.0) * 0.5) * (0.25 + reveal) * tw;
            if (s > 0) {
                float edge = wSeg(uv, previous, star);
                col += color2.rgb * smoothstep(wPx * 1.3, 0.0, edge) * smoothstep(0.008, 0.02, min(sd, length(uv - previous))) * reveal * 0.65;
            }
            previous = star;
        }
    }
    col += color1.rgb * light * 0.12;
    col += color1.rgb * (wFill(d - 0.006) + exp(-d * 40.0) * 0.4);
    float cycle = floor(time / 6.0), phase = fract(time / 6.0) * 4.0;
    if (phase < 1.0) {
        vec2 start = vec2(hash11(cycle) - 0.5, 0.25 + 0.2 * hash11(cycle + 1.0));
        vec2 head = start + vec2(0.5, -0.28) * phase;
        col += vec3(0.9) * smoothstep(0.003, 0.0, wSeg(uv, head - vec2(0.1, -0.056), head)) * (1.0 - phase);
    }
    float horizon = -0.4 + 0.07 * wRidge(uv.x * 3.0, 5.0);
    col = mix(col, color3.rgb * 0.3, wFill(uv.y - horizon));
    color = vec4(col, 1.0);
}
