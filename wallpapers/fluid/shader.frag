// Liquid paint seen from above: colours folding into each other, with the relief and shine of a wet surface.
float flow(vec2 p, float t, out vec2 q, out vec2 r) {
    q = vec2(fbm(p + vec2(0.0, t * 0.11)), fbm(p + vec2(5.2, 1.3) - t * 0.08));
    r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + t * 0.07), fbm(p + 2.2 * q + vec2(8.3, 2.8) - t * 0.09));
    return fbm(p + 2.1 * r);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = wUv(mouse * resolution);
    // the pointer stirs a vortex into the paint
    vec2 d = uv - m;
    float angle = exp(-dot(d, d) * 22.0) * touch * (2.2 + 0.5 * sin(time * 1.3));
    vec2 p = m + mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * d;
    p *= param1 * 1.35;
    float t = time * 0.55;

    vec2 q, r, q2, r2;
    float f = flow(p, t, q, r);
    float e = 0.012;
    float fx = flow(p + vec2(e, 0.0), t, q2, r2);
    float fy = flow(p + vec2(0.0, e), t, q2, r2);
    // veins where the colours meet
    float veins = fbm(p * 2.4 + r * 3.4 + t * 0.05);
    vec3 n = normalize(vec3(-(fx - f) / e * 0.2, -(fy - f) / e * 0.2, 1.0));

    vec3 col = color1.rgb;
    col = mix(col, color2.rgb, smoothstep(0.28, 0.72, f));
    col = mix(col, color3.rgb, smoothstep(0.38, 0.75, r.x));
    col = mix(col, color4.rgb, smoothstep(0.42, 0.74, q.y * 0.6 + r.y * 0.45));
    col = mix(col, color1.rgb * 0.35, smoothstep(0.52, 0.3, f) * 0.7);
    float stripe = abs(fract(veins * 7.0) - 0.5);
    col = mix(col, col * 1.5 + 0.12, smoothstep(0.09, 0.0, stripe) * smoothstep(0.4, 0.7, q.x) * 0.55);
    // small gold flecks carried along
    vec2 g = (p + r * 0.8) * 46.0;
    vec2 id = floor(g), cell = fract(g) - 0.25 - 0.5 * hash22(id);
    float fleck = exp(-dot(cell, cell) * 60.0) * step(0.93, hash21(id + 7.0)) * smoothstep(0.5, 0.75, r.y);

    vec3 light = normalize(vec3(-0.5, 0.6, 0.62));
    float diffuse = dot(n, light);
    col *= 0.62 + 0.55 * clamp(diffuse, 0.0, 1.0);
    vec3 halfway = normalize(light + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, halfway), 0.0), 55.0);
    float sheen = pow(max(dot(n, normalize(vec3(0.7, -0.35, 0.75))), 0.0), 14.0);
    col += vec3(1.0, 0.96, 0.92) * spec * 0.65 * param2;
    col += color4.rgb * sheen * 0.16 * param2;
    col += vec3(1.0, 0.8, 0.45) * fleck * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * 2.0 + hash21(id) * 40.0), 4.0)) * 0.8;
    // deep wells between the folds
    col *= 0.7 + 0.45 * smoothstep(0.18, 0.62, f);
    col *= 1.0 - 0.25 * dot(uv * 0.7, uv * 0.7);
    color = vec4(col, 1.0);
}
