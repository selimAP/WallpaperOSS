//! Spirit Tree | An ancient glowing tree on a floating island in a dream sky. | Leaf glow=#6dffc4; Spirit light=#fff0a8; Dream sky=#1a1650 | Spirits:0:2:1; Glow:0.2:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float float_ = 0.012 * sin(time * 0.45);
    vec3 col = mix(color3.rgb * 1.5 + vec3(0.12, 0.02, 0.12), color3.rgb * 0.35, smoothstep(-0.35, 0.45, uv.y));
    col += wStars(uv, 38.0, 0.14);
    col += color1.rgb * pow(fbm(uv * vec2(1.5, 4.0) + vec2(time * 0.012, 0.0)), 3.0) * 0.28;
    vec2 p = uv - vec2((mouse.x - 0.5) * 0.04, float_);
    col += color1.rgb * exp(-length((p - vec2(0.0, 0.14)) * vec2(0.85, 1.15)) * 4.2) * 0.4 * param2;
    // island
    float under = max(p.y + 0.26, -p.y - 0.26 - 0.2 * max(1.0 - pow(abs(p.x) / 0.42, 1.4), 0.0) - 0.07 * (vnoise(vec2(p.x * 24.0, 2.0)) - 0.5));
    under = max(under, abs(p.x) - 0.42);
    col = mix(col, color3.rgb * (0.25 + 0.5 * fbm(p * vec2(18.0, 34.0))), wFill(under));
    col = mix(col, color1.rgb * 0.28, wFill(wBox(p - vec2(0.0, -0.254), vec2(0.43, 0.009)) - 0.003));
    // trunk, roots and branches
    float wob = 0.012 * sin(p.y * 26.0);
    float trunk = wSeg(p + vec2(wob, 0.0), vec2(0.0, -0.25), vec2(0.0, 0.06)) - mix(0.055, 0.022, clamp((p.y + 0.25) / 0.3, 0.0, 1.0));
    for (int s = -1; s <= 1; s += 2) {
        float sx = float(s);
        trunk = min(trunk, wSeg(p, vec2(0.0, -0.21), vec2(sx * 0.16, -0.258)) - 0.012);
        trunk = min(trunk, wSeg(p, vec2(0.0, -0.03), vec2(sx * 0.17, 0.1)) - 0.016);
        trunk = min(trunk, wSeg(p, vec2(sx * 0.1, 0.045), vec2(sx * 0.26, 0.07)) - 0.008);
        trunk = min(trunk, wSeg(p, vec2(0.0, 0.03), vec2(sx * 0.07, 0.2)) - 0.012);
    }
    vec3 bark = vec3(0.07, 0.05, 0.1) + color1.rgb * 0.22 * smoothstep(0.78, 1.0, vnoise(vec2(p.x * 110.0 + wob * 200.0, p.y * 12.0 - time * 0.3))) * param2;
    col = mix(col, bark, wFill(trunk));
    for (int i = 0; i < 30; ++i) {
        float k = float(i);
        float a = hash11(k + 1.0) * 6.2831853, radius = sqrt(hash11(k + 4.0));
        vec2 c = vec2(cos(a) * 0.34, sin(a) * 0.15) * radius + vec2(0.0, 0.17) + 0.004 * vec2(sin(time * 0.8 + k), cos(time * 0.6 + k));
        vec2 q = p - c;
        float size = 0.045 + 0.035 * hash11(k + 7.0);
        if (dot(q, q) > size * size * 3.0) continue;
        float d = length(q) - size + (fbm(wRot(0.7) * q * 65.0 + k) - 0.47) * 0.06;
        vec3 leaf = color1.rgb * (0.2 + 0.55 * clamp(q.y / size * 0.6 + 0.4 + (vnoise(q * 150.0 + k) - 0.5), 0.0, 1.0)) * (0.85 + 0.15 * sin(time + k));
        col = mix(col, leaf, smoothstep(0.01, -0.006, d) * 0.9);
    }
    // hanging lights
    for (int i = 0; i < 9; ++i) {
        float k = float(i);
        float x = (k / 8.0 - 0.5) * 0.52;
        float top = 0.09 - 0.1 * abs(x) + 0.04 * hash11(k);
        float len = 0.07 + 0.1 * hash11(k + 3.0);
        vec2 end = vec2(x + 0.012 * sin(time * 0.9 + k), top - len);
        col = mix(col, color1.rgb * 0.5, wFill(wSeg(p, vec2(x, top), end) - 0.0006));
        float d = length(p - end);
        col += color2.rgb * (wFill(d - 0.0065) + exp(-d * 55.0) * 0.4) * param2;
    }
    for (int i = 0; i < 40; ++i) {
        float k = float(i);
        if (k > 20.0 * param1) break;
        float t = time * 0.12 * (0.5 + hash11(k)) + k * 2.4;
        vec2 c = vec2(cos(t) * (0.15 + 0.55 * hash11(k + 2.0)), -0.05 + 0.3 * sin(t * 0.7 + k) + 0.08 * sin(t * 2.0));
        col += color2.rgb * exp(-length(uv - c) * 190.0) * (0.55 + 0.45 * sin(time * 2.0 + k));
    }
    float cloud = fbm(uv * vec2(2.4, 6.0) - vec2(time * 0.025, 0.0));
    col = mix(col, color3.rgb * 1.6 + 0.12, smoothstep(0.45, 0.8, cloud) * smoothstep(-0.22, -0.48, uv.y) * 0.8);
    color = vec4(col, 1.0);
}
