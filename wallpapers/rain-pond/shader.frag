//! Rain Pond | A forest pond from above. The fish avoid your cursor. | Lily pads=#3f6b3a; Water=#0f2e2b; Fish=#ff7f5c | Rain:0:2:1; Fish speed:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 ripple = vec2(0.0);
    float rings = 0.0;
    for (int i = 0; i < 2; ++i) {
        vec2 g = uv * (4.0 + float(i) * 2.7) + float(i) * 3.1;
        vec2 base = floor(g);
        for (int x = -1; x <= 1; ++x) for (int y = -1; y <= 1; ++y) {
            vec2 id = base + vec2(float(x), float(y));
            float h = hash21(id + float(i) * 17.0);
            if (h > 0.45 * param1) continue;
            float phase = fract(time * 0.45 + h * 13.0);
            vec2 d = g - id - hash22(id);
            float r = length(d);
            float w = sin((r - phase) * 38.0) * smoothstep(0.14, 0.0, abs(r - phase * 0.9)) * (1.0 - phase);
            ripple += d / max(r, 0.001) * w * 0.012;
            rings += w;
        }
    }
    vec2 p = uv + ripple;
    vec3 col = color2.rgb * (0.6 + 0.9 * fbm(p * 2.2 + time * 0.015));
    col += vec3(0.4, 0.6, 0.6) * pow(fbm(p * 4.0 - time * 0.03), 4.0) * 0.8;
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float t = time * 0.16 * param2 + k * 2.2;
        vec2 c = vec2(0.52 * sin(t * (0.8 + 0.1 * k) + k), 0.27 * sin(t * 1.3 + k * 2.0));
        vec2 v = vec2(0.52 * (0.8 + 0.1 * k) * cos(t * (0.8 + 0.1 * k) + k), 0.35 * cos(t * 1.3 + k * 2.0));
        vec2 away = c - wMouse();
        c += normalize(away + 0.001) * 0.16 * exp(-dot(away, away) * 14.0);
        vec2 f = normalize(v);
        vec2 q = vec2(dot(p - c, f), dot(p - c, vec2(-f.y, f.x)));
        q.y += 0.018 * sin(q.x * 38.0 + time * 7.0 + k) * smoothstep(0.04, -0.08, q.x);
        float taper = mix(0.006, 0.033, smoothstep(-0.085, 0.015, q.x));
        float fish = max(wOval(q, vec2(0.085, taper)), -q.x - 0.085);
        float tail = max(abs(q.y) - (-q.x - 0.062) * 0.6, abs(q.x + 0.09) - 0.022);
        fish = min(fish, tail);
        col = mix(col, col * 0.55, smoothstep(0.03, -0.01, fish + 0.0));
        col = mix(col, color3.rgb * (0.6 + 0.5 * vnoise(q * 45.0 + k)), smoothstep(0.008, -0.006, fish) * 0.85);
    }
    col += vec3(0.55, 0.75, 0.75) * clamp(rings, 0.0, 1.0) * 0.22;
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        float a = k / 7.0 * 6.283 + 0.4;
        vec2 c = vec2(cos(a) * 0.74, sin(a) * 0.38) + (hash22(vec2(k, 3.0)) - 0.5) * 0.16 + 0.006 * vec2(sin(time * 0.4 + k), cos(time * 0.3 + k));
        float r = 0.06 + 0.055 * hash11(k + 8.0);
        vec2 q = wRot(k * 2.0 + 0.05 * sin(time * 0.2 + k)) * (p - c);
        float leaf = length(q) - r;
        leaf = max(leaf, q.x - abs(q.y) * 3.2);
        col *= 1.0 - 0.35 * smoothstep(0.03, -0.01, length(uv - c - vec2(0.018, -0.022)) - r);
        float veins = smoothstep(0.9, 1.0, cos(atan(q.y, q.x + 0.0001) * 11.0));
        col = mix(col, color1.rgb * (0.75 + 0.35 * smoothstep(r, 0.0, length(q)) + 0.18 * veins), wFill(leaf));
        if (mod(k, 3.0) < 0.5) {
            vec2 b = q - vec2(-0.015, 0.01);
            float petals = length(b) - 0.03 * (0.65 + 0.35 * abs(cos(atan(b.y, b.x + 0.0001) * 4.0)));
            col = mix(col, mix(vec3(1.0, 0.82, 0.35), vec3(0.98, 0.82, 0.86), smoothstep(0.004, 0.025, length(b))), wFill(petals));
        }
    }
    color = vec4(col, 1.0);
}
