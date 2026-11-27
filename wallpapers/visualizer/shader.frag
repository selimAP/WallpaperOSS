// Radial audio visualizer. Reacts to whatever the computer is playing.
float smoothBand(float x) {
    x = clamp(x, 0.0, 1.0) * 15.0;
    int i = int(floor(x));
    return mix(audioBand(i), audioBand(i + 1), smoothstep(0.0, 1.0, fract(x)));
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    uv -= (mouse - 0.5) * 0.02;
    float px = 1.5 / iResolution.y;
    float bass = (audioBand(0) + audioBand(1) + audioBand(2)) / 3.0;
    float radius = 0.2 + bass * 0.035 * param1;
    float d = length(uv);
    float angle = atan(uv.x, uv.y);

    vec3 col = mix(vec3(0.045, 0.02, 0.085), vec3(0.006, 0.006, 0.018), smoothstep(0.0, 0.85, d));
    float haze = fbm(uv * 2.5 + vec2(time * 0.03, -time * 0.02));
    col += mix(color1.rgb, color2.rgb, haze) * pow(haze, 3.0) * 0.22;

    const float bars = 96.0;
    float slot = (angle / 6.2831853 + 0.5) * bars;
    float index = floor(slot);
    float side = abs((index + 0.5) / bars * 2.0 - 1.0); // mirrored, bass at the top
    float level = smoothBand(side) * param1;
    float idle = 0.006 + 0.004 * sin(time * 1.6 + index * 0.35);
    float len = idle + level * 0.19;
    float width = smoothstep(0.34, 0.34 - px * d * bars, abs(fract(slot) - 0.5));
    float inner = radius + 0.018;
    float bar = width * smoothstep(inner - px, inner, d) * smoothstep(inner + len + px, inner + len, d);
    vec3 tint = mix(color1.rgb, color2.rgb, side);
    col = mix(col, tint * (0.85 + 0.5 * (d - inner) / 0.2), bar);
    col += tint * width * exp(-max(d - inner - len, 0.0) * 28.0) * step(inner, d) * (0.04 + level * 0.22);

    float ring = abs(d - radius);
    col += mix(color1.rgb, color2.rgb, 0.5 + 0.5 * sin(angle + time * 0.5)) * (smoothstep(px * 2.0, 0.0, ring) + exp(-ring * 45.0) * (0.35 + bass));
    col += color1.rgb * exp(-d * 11.0) * (0.12 + bass * 0.45);

    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        vec2 g = uv * (14.0 + k * 11.0) - vec2(0.0, time * (0.25 + k * 0.2));
        vec2 id = floor(g);
        float h = hash21(id + k * 31.0);
        if (h > 0.9)
            col += tint * smoothstep(0.13, 0.0, length(fract(g) - 0.25 - 0.5 * hash22(id))) * (0.25 + 0.7 * smoothBand(fract(h * 9.0))) * smoothstep(radius, radius + 0.25, d);
    }
    color = vec4(col, 1.0);
}
