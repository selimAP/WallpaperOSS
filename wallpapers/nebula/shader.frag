// Nebula: flight through stars in front of slowly drifting gas clouds.
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    uv += (mouse - 0.5) * 0.05;
    float t = time * 0.02;

    vec2 q = vec2(fbm(uv * 1.6 + t), fbm(uv * 1.6 - t + 4.7));
    float n = fbm(uv * 2.2 + q * 1.9);
    float m = fbm(uv * 3.1 - q * 1.4 + 9.0);
    vec3 col = vec3(0.006, 0.008, 0.022);
    col += color1.rgb * pow(clamp(n * 1.35 - 0.2, 0.0, 1.0), 2.4) * 1.1 * param2;
    col += color2.rgb * pow(clamp(m * 1.4 - 0.35, 0.0, 1.0), 2.2) * 0.9 * param2;
    col *= 0.55 + 0.45 * smoothstep(0.2, 0.7, fbm(uv * 4.0 + q));

    float angle = time * 0.012;
    vec2 ruv = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * uv;
    for (int i = 0; i < 5; ++i) {
        float depth = fract(float(i) / 5.0 + time * 0.035 * param1);
        float scale = mix(22.0, 1.2, depth);
        vec2 g = ruv * scale + float(i) * 37.7;
        vec2 id = floor(g);
        float h = hash21(id);
        if (h > 0.62) {
            vec2 d = fract(g) - 0.2 - 0.6 * hash22(id);
            float dist = length(d) / scale;
            float fade = smoothstep(0.0, 0.25, depth) * smoothstep(1.0, 0.8, depth);
            vec3 star = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), fract(h * 13.0));
            float size = 0.0016 + 0.0028 * depth;
            col += star * fade * (smoothstep(size, 0.0, dist) * 1.3 + 0.0008 * depth / (dist + 0.004) * smoothstep(0.45, 0.1, length(d)));
        }
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
