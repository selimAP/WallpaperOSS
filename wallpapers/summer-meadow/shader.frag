//! Summer Meadow | Tall grass swaying in the wind with drifting dandelion seeds. | Sky=#79bdf0; Grass=#5ea83c; Flowers=#ffd23f | Wind:0:2:1; Seeds:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(vec3(0.93, 0.97, 0.98), color1.rgb, smoothstep(-0.1, 0.4, uv.y));
    float cloud = fbm(uv * vec2(1.8, 3.4) + vec2(time * 0.018 * param1, 0.0) + fbm(uv * 5.0) * 0.5);
    col = mix(col, vec3(1.0), smoothstep(0.48, 0.7, cloud) * smoothstep(-0.05, 0.15, uv.y));
    col = mix(col, mix(color2.rgb, color1.rgb, 0.5), wFill(uv.y + 0.11 - 0.09 * wRidge(uv.x * 1.6, 2.0)));
    col = mix(col, mix(color2.rgb, color1.rgb, 0.22) * 1.05, wFill(uv.y + 0.19 - 0.07 * wRidge(uv.x * 2.6, 9.0)));
    for (int layer = 0; layer < 5; ++layer) {
        float k = float(layer);
        float top = -0.23 - k * 0.055;
        float density = 55.0 - k * 7.0;
        float gust = sin(time * 1.5 * param1 + uv.x * 3.0 + k) + 0.5 * sin(time * 2.7 * param1 + uv.x * 7.0);
        float base = top + 0.02 * wRidge(uv.x * 4.0, k * 5.0);
        vec3 tint = color2.rgb * (1.05 - k * 0.13);
        col = mix(col, tint * 0.9, wFill(uv.y - base + 0.025));
        float height = 0.085 + 0.025 * k;
        float h = (uv.y - base + 0.03) / height;
        if (h > 0.0 && h < 1.0) {
            float x = (uv.x - h * h * 0.03 * gust * param1) * density;
            for (int o = 0; o < 2; ++o) {
                float xx = x + float(o) * 0.5;
                float id = floor(xx);
                float tall = 0.45 + 0.55 * hash11(id + k * 31.0 + float(o) * 7.0);
                float f = fract(xx) - 0.5 - (hash11(id + 3.0) - 0.5) * h * 0.8;
                float blade = step(h, tall) * smoothstep(0.24, 0.1, abs(f) / max(1.0 - h / tall, 0.05) * 0.5);
                col = mix(col, tint * (0.75 + 0.55 * h + 0.2 * hash11(id)), blade);
            }
        }
        vec2 g = vec2((uv.x - 0.015 * gust * param1) * (14.0 - k * 1.6) + k * 7.0, uv.y);
        float id = floor(g.x);
        if (hash11(id * 3.1 + k) > 0.55) {
            vec2 c = vec2((id + 0.3 + 0.4 * hash11(id + 5.0) - k * 7.0) / (14.0 - k * 1.6) + 0.015 * gust * param1, base + 0.01 + 0.05 * hash11(id + k * 2.0));
            vec2 q = uv - c;
            float size = 0.007 + 0.0025 * k;
            float petals = length(q) - size * (0.75 + 0.25 * cos(atan(q.y, q.x + 0.00001) * 6.0));
            col = mix(col, hash11(id + 9.0) > 0.45 ? color3.rgb : vec3(0.98, 0.97, 0.92), wFill(petals));
            col = mix(col, vec3(0.75, 0.4, 0.1), wFill(length(q) - size * 0.3));
        }
    }
    for (int i = 0; i < 28; ++i) {
        float k = float(i);
        if (k > 14.0 * param2) break;
        float t = fract(hash11(k) + time * 0.022 * (0.5 + hash11(k + 2.0)) * (0.3 + param1));
        vec2 c = vec2(t * 2.2 - 1.1, -0.2 + 0.55 * hash11(k + 4.0) + 0.05 * sin(time * 0.8 + k * 3.0));
        vec2 away = c - wMouse();
        c += normalize(away + 0.001) * 0.12 * exp(-dot(away, away) * 16.0);
        vec2 q = uv - c;
        float s = 0.011 + 0.012 * hash11(k + 6.0);
        float d = length(q - vec2(0.0, s));
        float spokes = smoothstep(0.75, 1.0, cos(atan(q.y - s, q.x + 0.00001) * 11.0 + k));
        col = mix(col, vec3(1.0), clamp(spokes * smoothstep(s, s * 0.3, d) + wFill(d - s * 0.18) + wFill(wSeg(q, vec2(0.0, s), vec2(-0.004, -s * 0.6)) - 0.0006), 0.0, 1.0) * 0.85);
    }
    color = vec4(col, 1.0);
}
