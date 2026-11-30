//! Balloon Valley | Hot air balloons drifting over a misty valley at sunrise. | Dawn=#ffbe8a; Valley=#4a5f8e; Balloons=#e0475f | Drift:0:2.5:1; Balloons:0.2:1:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color1.rgb * 1.1, mix(color2.rgb, vec3(0.65, 0.78, 0.95), 0.6), smoothstep(-0.05, 0.42, uv.y));
    col += vec3(1.0, 0.85, 0.6) * exp(-length(uv - vec2(-0.45, -0.02)) * 4.5) * 0.55;
    for (int i = 0; i < 4; ++i) {
        float k = float(i) / 3.0;
        float x = uv.x + (mouse.x - 0.5) * 0.06 * k;
        float h = -0.03 - 0.34 * k + wRidge(x * (2.2 + k), float(i) * 6.0 + 1.0) * (0.2 - 0.05 * k);
        vec3 hill = mix(mix(color2.rgb, color1.rgb, 0.55), color2.rgb * 0.42, k);
        col = mix(col, hill, wFill(uv.y - h));
        float mist = fbm(vec2(x * 3.0 + time * 0.015 * param1 * (1.0 + k), uv.y * 12.0));
        col = mix(col, mix(color1.rgb, vec3(1.0), 0.4), smoothstep(h - 0.02, h - 0.17, uv.y) * mist * 0.75 * (1.0 - 0.5 * k) * wFill(uv.y - h));
    }
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        if (k >= 7.0 * param2) break;
        float s = i == 0 ? 0.115 : 0.025 + 0.045 * hash11(k + 2.0);
        float x = i == 0 ? 0.26 + 0.12 * sin(time * 0.03 * param1) : (fract(k * 0.618 + time * 0.006 * param1 * (0.4 + s * 9.0)) * 2.2 - 1.1);
        float y = i == 0 ? 0.07 : 0.03 + 0.3 * hash11(k + 5.0);
        vec2 q = (uv - vec2(x, y + 0.012 * sin(time * 0.5 + k * 2.0))) / s;
        float top = length(q) - 1.0;
        float k2 = clamp((-q.y) / 1.45, 0.0, 1.0);
        float cone = max(abs(q.x) - mix(0.98, 0.22, k2 * k2 * 0.6 + k2 * 0.4), max(q.y, -q.y - 1.45));
        float env = min(max(top, -q.y), cone);
        float lon = asin(clamp(q.x / max(mix(1.0, 0.25, k2), sqrt(max(1.0 - q.y * q.y, 0.05)) * step(0.0, q.y)), -1.0, 1.0));
        float stripe = step(0.5, fract(lon * 1.9 + k * 0.37));
        vec3 base = mod(k, 3.0) < 0.5 ? color3.rgb : mod(k, 3.0) < 1.5 ? color3.brg : color3.gbr;
        vec3 fabric = mix(base, vec3(0.98, 0.9, 0.75), stripe) * (0.72 + 0.4 * smoothstep(0.9, -0.7, q.x));
        float haze = clamp(0.5 - s * 5.0, 0.0, 0.4);
        col = mix(col, mix(fabric, col, haze), wFill(env * s));
        float ropes = min(wSeg(q, vec2(-0.2, -1.45), vec2(-0.15, -1.75)), wSeg(q, vec2(0.2, -1.45), vec2(0.15, -1.75)));
        float basket = wBox(q - vec2(0.0, -1.87), vec2(0.18, 0.13)) - 0.02;
        col = mix(col, vec3(0.25, 0.14, 0.1), wFill(min(basket, ropes - 0.012) * s));
        float flame = wOval(q - vec2(0.0, -1.55), vec2(0.07, 0.13));
        col += vec3(1.0, 0.65, 0.2) * wFill(flame * s) * step(0.65, vnoise(vec2(time * 0.9, k * 11.0)));
    }
    color = vec4(col, 1.0);
}
