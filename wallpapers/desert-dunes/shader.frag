//! Golden Dunes | Soft sand dunes under a wide evening sky. | Sunlit sand=#f0a35e; Shadow sand=#7a3b4a; Sky=#5a78b8 | Blowing sand:0:2:1; Sun height:0:1:0.5
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 sun = vec2(-0.38, 0.06 + 0.25 * param2);
    vec3 col = mix(color1.rgb * 1.2 + 0.1, color3.rgb, smoothstep(-0.02, 0.42, uv.y));
    col += vec3(1.0, 0.85, 0.6) * (wFill(length(uv - sun) - 0.055) * 0.8 + exp(-length(uv - sun) * 7.0) * 0.35);
    for (int i = 0; i < 5; ++i) {
        float k = float(i) / 4.0;
        float x = uv.x + (mouse.x - 0.5) * 0.07 * k + float(i) * 1.37;
        float f = 2.2 + k * 0.7;
        float phase = x * f + 1.6 * vnoise(vec2(x * 0.9, float(i)));
        float crest = 1.0 - abs(sin(phase));
        float height = 0.02 - k * 0.32 + (0.035 + k * 0.07) * crest * sqrt(crest);
        float below = max(height - uv.y, 0.0);
        // the shadow edge starts at the crest and sweeps sideways down the slope
        float shifted = x - below * 1.1 - 0.05 * sin(below * 26.0);
        float side = sin(2.0 * (shifted * f + 1.6 * vnoise(vec2(shifted * 0.9, float(i)))));
        float lit = smoothstep(-0.06 - below * 1.5, 0.06 + below * 1.5, side);
        vec3 sand = mix(color2.rgb * (1.05 - 0.35 * k), color1.rgb * (1.05 - 0.2 * k), lit);
        float ripple = sin((uv.y + 0.012 * sin(x * 14.0)) * (300.0 - k * 160.0) + vnoise(uv * vec2(6.0, 3.0) + float(i)) * 8.0);
        sand *= 1.0 + 0.035 * ripple * k;
        sand = mix(sand, col, (1.0 - k) * 0.5);
        sand = mix(sand, color1.rgb * 1.25, smoothstep(0.005, 0.0, below) * 0.5);
        col = mix(col, sand, wFill(uv.y - height));
        float dust = fbm(vec2(x * 4.0 - time * (0.12 + 0.1 * k), (uv.y - height) * 38.0));
        col += color1.rgb * smoothstep(0.55, 0.9, dust) * exp(-abs(uv.y - height - 0.008) * 55.0) * 0.3 * param1;
    }
    col += (hash21(fragCoord) - 0.5) * 0.025;
    color = vec4(col, 1.0);
}
