// Digital rain with procedurally drawn glyphs.
float glyph(vec2 cell, float seed) {
    // 5x7 dot matrix, mirrored for a more letter-like look
    vec2 p = floor(cell * vec2(7.0, 9.0)) - 1.0;
    if (p.x < 0.0 || p.x > 4.0 || p.y < 0.0 || p.y > 6.0)
        return 0.0;
    float on = step(0.52, hash21(p + seed * 91.7));
    vec2 f = fract(cell * vec2(7.0, 9.0)) - 0.5;
    return on * smoothstep(0.7, 0.35, max(abs(f.x), abs(f.y)));
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    float rows = floor(mix(30.0, 80.0, param2));
    vec2 size = vec2(iResolution.y / rows) * vec2(0.72, 1.0);
    vec2 g = fragCoord / size;
    vec2 id = floor(g);
    vec3 col = vec3(0.0, 0.012, 0.006);

    for (int i = 0; i < 2; ++i) {
        float seed = hash21(vec2(id.x, float(i) * 13.0));
        float speed = (5.0 + seed * 13.0) * param1;
        float period = rows * (1.0 + hash11(seed * 53.0));
        float head = mod(-time * speed - seed * 800.0, period) - period * 0.25;
        float d = id.y - head;
        float trail = 10.0 + 22.0 * hash11(seed * 7.0);
        if (d < 0.0 || d > trail)
            continue;
        float change = floor(time * (0.6 + 4.0 * step(0.9, hash21(id))) + hash21(id) * 30.0);
        float ch = glyph(fract(g), hash21(id + change * 0.37));
        float fade = pow(1.0 - d / trail, 1.7) * (i == 0 ? 1.0 : 0.55);
        vec3 tint = mix(color1.rgb * fade, color2.rgb, smoothstep(2.0, 0.0, d));
        col += tint * ch * 1.35;
        col += color1.rgb * fade * 0.045;
    }
    vec2 uv = fragCoord / iResolution.xy - 0.5;
    col *= 1.0 - 0.55 * dot(uv, uv);
    color = vec4(col, 1.0);
}
