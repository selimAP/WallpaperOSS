//! Lantern River | Paper lanterns drifting down a river and rising into the night. | Lantern light=#ffab4a; River=#14304f; Sky=#0b1230 | Lanterns:0:2:1; Current:0:2:1
vec3 lantern(vec2 q, float s, float glow) {
    float body = wBox(q, vec2(0.55 + 0.12 * q.y / s, 0.75) * s) - 0.2 * s;
    float inner = 1.0 - 0.5 * length(q + vec2(0.0, 0.5 * s)) / s;
    return color1.rgb * (wFill(body) * (0.55 + 0.8 * clamp(inner, 0.0, 1.0)) + exp(-max(body, 0.0) / s * 1.8) * 0.18 * glow);
}
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float horizon = -0.02;
    bool water = uv.y < horizon;
    vec3 col = mix(color3.rgb * 1.7, color3.rgb * 0.45, smoothstep(0.0, 0.5, uv.y)) + wStars(uv, 40.0, 0.13) * step(horizon, uv.y);
    float hill = horizon + 0.03 + 0.1 * wRidge(uv.x * 2.4, 4.0) * smoothstep(0.1, 0.8, abs(uv.x));
    col = mix(col, color3.rgb * 0.35, wFill(uv.y - hill) * step(horizon, uv.y));
    if (water) {
        float dy = horizon - uv.y;
        float wave = vnoise(vec2(uv.x * 9.0 / (dy + 0.3), 0.5 / (dy + 0.03) + time * 0.6 * param2));
        col = mix(color3.rgb * 1.2, color2.rgb * 0.55, smoothstep(0.0, 0.35, dy)) + color2.rgb * pow(wave, 3.0) * 0.5;
    }
    for (int i = 0; i < 16; ++i) {
        float k = float(i);
        if (k > 8.0 * param1) break;
        float z = hash11(k * 2.3 + 1.0);
        float s = mix(0.006, 0.038, z * z);
        float x = fract(hash11(k + 7.0) + time * 0.008 * param2 * (0.4 + z)) * 2.2 - 1.1;
        float y = horizon - 0.015 - z * z * 0.36;
        vec2 q = uv - vec2(x, y + s * 0.5 + 0.002 * sin(time * 1.5 + k));
        col += lantern(q, s, 1.0) * wFill(-1.0) * step(horizon - 0.5, uv.y);
        if (water) {
            float below = y - s * 0.6 - uv.y;
            float rx = uv.x - x + 0.012 * sin(uv.y * 160.0 + time * 2.0 + k) * smoothstep(0.0, 0.1, below);
            col += color1.rgb * smoothstep(s * 1.1, 0.0, abs(rx)) * step(0.0, below) * exp(-below / (s * 5.0)) * 0.45 * step(0.35, vnoise(vec2(k, uv.y * 130.0 - time)));
        }
    }
    for (int i = 0; i < 28; ++i) {
        float k = float(i) + 40.0;
        if (k > 40.0 + 14.0 * param1) break;
        float rise = fract(hash11(k) + time * 0.006 * (0.6 + hash11(k + 2.0)));
        float s = mix(0.016, 0.004, rise) * (0.6 + hash11(k + 5.0));
        vec2 c = vec2((hash11(k + 1.0) - 0.5) * 1.6 + 0.04 * sin(time * 0.2 + k) + (mouse.x - 0.5) * 0.05 * rise, mix(0.02, 0.58, rise));
        col += lantern(uv - c, s, 0.8) * (1.0 - rise * 0.5);
    }
    color = vec4(col, 1.0);
}
