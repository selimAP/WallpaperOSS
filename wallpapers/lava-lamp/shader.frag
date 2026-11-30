//! Lava Lamp Flow | Warm blobs rising and merging. The cursor attracts them. | Blob=#ff5d3d; Blob light=#ffc94a; Liquid=#2a1240 | Speed:0:2.5:1; Blob size:0.5:1.6:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float aspect = resolution.x / resolution.y;
    float field = 0.0;
    float height = 0.0;
    for (int i = 0; i < 12; ++i) {
        float k = float(i);
        float h = hash11(k * 2.1 + 3.0);
        float t = time * param1 * (0.07 + 0.07 * h) + k * 1.7;
        vec2 c = vec2((k / 11.0 - 0.5) * aspect * 0.95 + 0.09 * sin(t * 0.8 + k), 0.52 * sin(t));
        float radius = (0.055 + 0.07 * hash11(k + 8.0)) * param2;
        vec2 d = (uv - c) * vec2(1.0, 0.85 + 0.15 * abs(sin(t)));
        float w = radius * radius / (dot(d, d) + 0.0008);
        field += w;
        height += w * c.y;
    }
    vec2 dm = uv - wMouse();
    field += 0.0045 / (dot(dm, dm) + 0.003);
    // pools of wax at the top and bottom
    field += 0.0022 / (wSq(uv.y + 0.54 + 0.015 * sin(uv.x * 9.0 + time * 0.3)) + 0.0008);
    field += 0.0012 / (wSq(uv.y - 0.55 + 0.012 * sin(uv.x * 7.0 - time * 0.2)) + 0.0008);
    vec3 liquid = mix(color3.rgb * 1.5 + color1.rgb * 0.12, color3.rgb * 0.45, smoothstep(-0.5, 0.45, uv.y));
    vec3 col = liquid + color1.rgb * smoothstep(0.15, 1.0, field) * 0.35;
    vec3 wax = mix(color2.rgb, color1.rgb, smoothstep(-0.45, 0.35, uv.y));
    float inside = smoothstep(0.96, 1.06, field);
    vec3 body = wax * (0.92 + 0.26 * smoothstep(1.0, 3.0, field)) + color2.rgb * 0.08 * smoothstep(2.0, 8.0, field);
    col = mix(col, body, inside);
    col *= 1.0 - 0.45 * smoothstep(0.3, 0.9, abs(uv.x) / aspect * 1.5);
    color = vec4(col, 1.0);
}
