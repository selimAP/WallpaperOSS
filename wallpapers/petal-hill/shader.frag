//! Petal Hill | A blossoming tree on a hill with petals carried by the wind. | Blossom=#ffb7cf; Sky=#7fb2e8; Grass=#4f8a58 | Wind:0:2:1; Petals:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(vec3(1.0, 0.9, 0.86), color2.rgb, smoothstep(-0.2, 0.45, uv.y));
    float cloud = fbm(uv * vec2(2.2, 4.0) + vec2(time * 0.012, 0.0));
    col = mix(col, vec3(1.0, 0.97, 0.96), smoothstep(0.52, 0.8, cloud) * 0.85);
    col = mix(col, mix(color3.rgb, color2.rgb, 0.65), wFill(uv.y + 0.2 - 0.09 * wRidge(uv.x * 1.8, 1.0)));
    col = mix(col, mix(color3.rgb, color2.rgb, 0.35), wFill(uv.y + 0.27 - 0.08 * wRidge(uv.x * 2.4, 8.0)));
    float ground = -0.25 - 0.55 * wSq(uv.x - 0.22) * 0.5;
    col = mix(col, color3.rgb * (0.75 + 0.3 * vnoise(uv * vec2(90.0, 150.0)) + 0.4 * smoothstep(0.12, 0.0, ground - uv.y)), wFill(uv.y - ground));
    float sway = 0.006 * param1 * sin(time * 0.9);
    vec2 base = vec2(0.24, -0.26);
    float trunk = wSeg(uv, base, base + vec2(0.01, 0.17)) - mix(0.032, 0.014, clamp((uv.y - base.y) / 0.17, 0.0, 1.0));
    trunk = min(trunk, wSeg(uv, base + vec2(0.01, 0.15), base + vec2(-0.14, 0.31)) - 0.01);
    trunk = min(trunk, wSeg(uv, base + vec2(0.005, 0.12), base + vec2(0.17, 0.28)) - 0.01);
    trunk = min(trunk, wSeg(uv, base + vec2(0.01, 0.16), base + vec2(0.025, 0.38)) - 0.008);
    col = mix(col, vec3(0.22, 0.13, 0.14), wFill(trunk));
    for (int i = 0; i < 26; ++i) {
        float k = float(i);
        float a = hash11(k) * 6.283, r = sqrt(hash11(k + 3.0));
        vec2 c = base + vec2(0.015, 0.34) + vec2(cos(a) * 0.27, sin(a) * 0.13) * r + vec2(sway * (1.0 + hash11(k + 1.0)), 0.0);
        vec2 q = uv - c;
        float size = 0.045 + 0.035 * hash11(k + 6.0);
        if (dot(q, q) > size * size * 2.5) continue;
        float d = length(q) - size + (fbm(q * 55.0 + k) - 0.47) * 0.055;
        vec3 tint = mix(color1.rgb * 0.82, mix(color1.rgb, vec3(1.0), 0.45), clamp(q.y / size * 0.7 + 0.5 + (vnoise(q * 120.0) - 0.5), 0.0, 1.0));
        col = mix(col, tint, smoothstep(0.008, -0.004, d) * 0.96);
    }
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        vec2 g = uv * (7.0 + k * 4.0);
        g.x += time * param1 * (0.5 + k * 0.12) + sin(g.y + time * 0.7) * 0.3;
        g.y += time * (0.22 + k * 0.05) + sin(g.x * 0.8) * 0.35;
        vec2 id = floor(g);
        if (hash21(id + k * 23.0) < 0.14 * param2) {
            vec2 q = wRot(time * 1.4 * (hash21(id) - 0.5) * 3.0 + hash21(id + 1.0) * 6.0) * (fract(g) - 0.3 - 0.4 * hash22(id));
            float petal = wOval(q, vec2(0.1, 0.055 * (0.35 + 0.65 * abs(sin(time * 2.0 + id.x))))) ;
            petal = max(petal, -(length(q - vec2(0.11, 0.0)) - 0.032));
            col = mix(col, mix(color1.rgb, vec3(1.0), 0.15 * k), smoothstep(0.012, -0.012, petal));
        }
    }
    color = vec4(col, 1.0);
}
