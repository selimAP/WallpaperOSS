//! Highway Light Trails | Long exposure traffic on a curving night highway. | Headlights=#ffe3b0; Tail lights=#ff2f4a; City blue=#101a3a | Traffic:0:2:1; Speed:0:2.5:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float horizon = 0.17;
    vec3 col = mix(color3.rgb * 1.6, color3.rgb * 0.4, smoothstep(horizon, 0.5, uv.y)) + wStars(uv, 40.0, 0.07);
    col += vec3(0.5, 0.25, 0.35) * exp(-abs(uv.y - horizon) * 14.0) * 0.55;
    float bx = floor(uv.x * 28.0);
    float top = horizon + 0.02 + 0.13 * pow(hash11(bx), 2.0);
    if (uv.y > horizon && uv.y < top) {
        col = color3.rgb * 0.45;
        vec2 g = vec2(uv.x * 140.0, uv.y * 110.0);
        col += vec3(1.0, 0.75, 0.45) * step(0.84, hash21(floor(g))) * step(0.4, fract(g.x)) * step(0.4, fract(g.y)) * 0.7;
    }
    if (uv.y <= horizon) {
        float dy = horizon - uv.y + 0.012;
        float z = 0.14 / dy;
        float curve = 0.22 * sin(z * 0.55 + 0.6) * smoothstep(0.0, 4.0, z) + (mouse.x - 0.5) * 0.1;
        float x = (uv.x - curve * (1.0 - dy)) / dy;
        col = color3.rgb * (0.3 + 0.2 * vnoise(vec2(x * 3.0, z * 8.0)));
        if (abs(x) < 1.7) col = vec3(0.035, 0.037, 0.05) + color3.rgb * 0.15 * vnoise(vec2(x * 20.0, z * 20.0));
        col += vec3(0.3) * smoothstep(0.015, 0.0, abs(abs(x) - 1.62));
        col += vec3(0.7, 0.55, 0.2) * smoothstep(0.012, 0.0, abs(abs(x) - 0.07)) * 0.5;
        for (int i = 0; i < 8; ++i) {
            float k = float(i);
            float dir = k < 4.0 ? -1.0 : 1.0;
            float lane = dir * (0.28 + 0.38 * mod(k, 4.0) + 0.06 * (hash11(k) - 0.5));
            vec3 tint = dir < 0.0 ? color1.rgb : color2.rgb;
            float flow = fract(z * 0.13 + time * param2 * (0.25 + 0.15 * hash11(k + 4.0)) * dir + hash11(k + 2.0));
            float streak = smoothstep(0.0, 0.7, flow) * smoothstep(1.0, 0.97, flow) * step(hash11(k + 8.0), 0.55 * param1);
            float base = 0.08 * param1;
            for (int s = -1; s <= 1; s += 2) {
                float dist = abs(x - lane - float(s) * 0.075);
                col += tint * (smoothstep(0.022, 0.0, dist) + 0.012 / (dist + 0.05) * 0.35) * (streak * 1.25 + base) * smoothstep(0.012, 0.05, dy);
            }
        }
        float pole = fract(z * 0.9);
        col += vec3(1.0, 0.7, 0.35) * exp(-length(vec2((abs(x) - 1.85) * dy, (pole - 0.5) * 0.03)) * 260.0);
        col = mix(col, vec3(0.45, 0.25, 0.35) * 0.55, exp(-dy * 24.0));
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
