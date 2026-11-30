//! Constellation Web | Drifting points that connect to each other and to your cursor. | Points=#9fd8ff; Cursor links=#ff9fd0; Background=#0a0e1d | Motion:0:2.5:1; Reach:0.4:1.6:1
vec2 node(vec2 id) {
    vec2 h = hash22(id);
    return id + 0.5 + 0.38 * vec2(sin(time * 0.35 * param1 * (0.5 + h.x) + h.y * 40.0), cos(time * 0.3 * param1 * (0.5 + h.y) + h.x * 40.0));
}
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float scale = 6.0;
    vec2 p = uv * scale;
    vec2 base = floor(p);
    vec2 cursor = wMouse() * scale;
    vec3 col = color3.rgb * (1.35 - 0.7 * length(uv));
    col += color1.rgb * 0.05 * pow(fbm(uv * 2.0 + time * 0.01), 2.0);
    float px = scale / resolution.y;
    float reach = 1.5 * param2;
    vec2 n[9];
    for (int i = 0; i < 9; ++i)
        n[i] = node(base + vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0));
    vec2 center = n[4];
    for (int i = 0; i < 9; ++i) {
        float d = length(p - n[i]);
        float tw = 0.7 + 0.3 * sin(time * 2.0 + hash21(base + float(i)) * 20.0);
        col += color1.rgb * (smoothstep(0.05, 0.05 - px * 2.0, d) + exp(-d * 13.0) * 0.3) * tw * step(abs(float(i) - 4.0), 0.5);
        if (i == 4) continue;
        float len = length(center - n[i]);
        float strength = smoothstep(reach, reach * 0.45, len);
        col += color1.rgb * smoothstep(px * 1.6, 0.0, wSeg(p, center, n[i])) * strength * 0.42;
    }
    // links between the direct neighbours, so connections continue across cells
    col += color1.rgb * smoothstep(px * 1.6, 0.0, wSeg(p, n[1], n[3])) * smoothstep(reach, reach * 0.45, length(n[1] - n[3])) * 0.42;
    col += color1.rgb * smoothstep(px * 1.6, 0.0, wSeg(p, n[1], n[5])) * smoothstep(reach, reach * 0.45, length(n[1] - n[5])) * 0.42;
    col += color1.rgb * smoothstep(px * 1.6, 0.0, wSeg(p, n[7], n[3])) * smoothstep(reach, reach * 0.45, length(n[7] - n[3])) * 0.42;
    col += color1.rgb * smoothstep(px * 1.6, 0.0, wSeg(p, n[7], n[5])) * smoothstep(reach, reach * 0.45, length(n[7] - n[5])) * 0.42;
    for (int i = 0; i < 9; ++i) {
        float len = length(n[i] - cursor);
        float strength = smoothstep(2.8 * param2, 0.3, len);
        col += color2.rgb * smoothstep(px * 2.0, 0.0, wSeg(p, cursor, n[i])) * strength * 0.4 * step(abs(float(i) - 4.0), 0.5);
        col += color2.rgb * exp(-length(p - n[i]) * 11.0) * strength * 0.35 * step(abs(float(i) - 4.0), 0.5);
    }
    float cd = length(p - cursor);
    col += color2.rgb * (smoothstep(0.08, 0.08 - px * 2.0, cd) + exp(-cd * 3.0) * 0.18);
    color = vec4(col, 1.0);
}
