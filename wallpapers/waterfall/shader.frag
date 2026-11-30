//! Hidden Waterfall | A waterfall dropping between mossy cliffs into a turquoise pool. | Water=#7fe3e0; Moss=#2f6b45; Rock=#1d2830 | Flow:0.2:2:1; Mist:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = mix(color3.rgb * 1.2, color1.rgb * 0.8, smoothstep(0.1, 0.5, uv.y));
    float pool = -0.26;
    float rocks = fbm(uv * vec2(7.0, 4.0));
    float cracks = fbm(uv * vec2(18.0, 7.0) + 4.0);
    vec3 cliff = color3.rgb * (0.45 + 1.1 * rocks) * (0.75 + 0.5 * cracks);
    cliff = mix(cliff, color2.rgb * (0.45 + 1.0 * cracks), smoothstep(0.46, 0.66, fbm(uv * 5.0 + 11.0) + uv.y * 0.15));
    float inner = 0.17 + 0.09 * wRidge(uv.y * 6.0, 2.0) - 0.04 * uv.y;
    col = mix(col, color3.rgb * (0.35 + 0.5 * rocks), wFill(uv.y - 0.34 - 0.05 * wRidge(uv.x * 8.0, 7.0)));
    float width = 0.075 + 0.055 * smoothstep(0.34, pool, uv.y);
    float fallx = uv.x - 0.012 * sin(uv.y * 8.0);
    float inFall = smoothstep(width + 0.02, width - 0.02, abs(fallx) + 0.02 * (vnoise(vec2(uv.x * 50.0, uv.y * 8.0 + time * 4.0 * param1)) - 0.5));
    inFall *= step(uv.y, 0.35);
    float streak = vnoise(vec2(fallx * 90.0, uv.y * 7.0 + time * 4.5 * param1)) * 0.6 + vnoise(vec2(fallx * 190.0, uv.y * 13.0 + time * 7.0 * param1)) * 0.4;
    vec3 water = mix(color1.rgb * 0.7, vec3(0.95, 1.0, 1.0), smoothstep(0.35, 0.8, streak));
    col = mix(col, water, inFall * 0.95);
    col = mix(col, cliff * (0.55 + 0.45 * smoothstep(inner, inner + 0.25, abs(uv.x))), wFill(inner - abs(uv.x)));
    if (uv.y < pool) {
        float dy = pool - uv.y;
        float d = length(vec2(uv.x, dy * 3.2));
        float rings = sin(d * 55.0 - time * 5.0 * param1 + vnoise(uv * 14.0) * 3.0);
        vec3 surf = mix(color1.rgb * 0.65, color3.rgb * 0.6, smoothstep(0.0, 0.24, dy));
        surf += color1.rgb * smoothstep(0.55, 1.0, rings) * exp(-d * 2.6) * 0.45;
        surf = mix(surf, color2.rgb * 0.35, smoothstep(0.35, 0.85, abs(uv.x)) * 0.8);
        col = surf;
    }
    float mist = fbm(vec2(uv.x * 7.0 + sin(time * 0.3), uv.y * 9.0 - time * 0.5));
    col = mix(col, vec3(0.88, 0.97, 0.97), clamp(smoothstep(0.3, 0.85, mist) * exp(-length((uv - vec2(0.0, pool + 0.015)) * vec2(3.0, 6.5))) * 1.5 * param2, 0.0, 0.95));
    // foliage frame
    for (int s = -1; s <= 1; s += 2) {
        vec2 p = uv - vec2(float(s) * 0.84, 0.3);
        float leaf = length(p * vec2(1.0, 1.25)) - 0.27 + (fbm(wRot(0.65) * uv * 17.0 + fbm(wRot(-0.4) * uv * 39.0) * 1.8 + vec2(sin(time * 0.6) * 0.25, 0.0)) - 0.5) * 0.2;
        col = mix(col, color2.rgb * (0.2 + 0.55 * fbm(wRot(0.9) * uv * 26.0)), wFill(leaf));
    }
    for (int i = 0; i < 5; ++i) {
        float k = float(i);
        vec2 c = vec2((hash11(k) - 0.5) * 0.52, pool - 0.015 - 0.09 * hash11(k + 3.0));
        float rock = wOval(uv - c, vec2(0.025 + 0.04 * hash11(k + 6.0), 0.016 + 0.012 * hash11(k + 1.0)));
        if (abs(c.x) > 0.07)
            col = mix(col, color3.rgb * (0.5 + 2.0 * smoothstep(-0.01, 0.025, uv.y - c.y)), wFill(rock));
    }
    color = vec4(col, 1.0);
}
