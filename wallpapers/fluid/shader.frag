// Liquid colour flow made from domain-warped noise.
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.y;
    vec2 p = uv * param1 + (mouse - 0.5) * 0.25;
    float t = time * 0.06;
    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3 - t)));
    vec2 r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2) + t * 0.7), fbm(p + 2.2 * q + vec2(8.3, 2.8) - t * 0.6));
    float f = fbm(p + 2.4 * r);

    vec3 col = mix(color1.rgb, color2.rgb, smoothstep(0.2, 0.75, f));
    col = mix(col, color3.rgb, smoothstep(0.3, 0.85, r.x));
    col = mix(col, color4.rgb, smoothstep(0.35, 0.8, q.y) * 0.8);
    col *= 0.45 + 0.9 * smoothstep(0.1, 0.9, f);
    col += pow(smoothstep(0.55, 0.85, f * r.y * 1.7), 3.0) * 0.25 * param2;
    color = vec4(col, 1.0);
}
