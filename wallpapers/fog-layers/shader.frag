//! Fog Layers | Morning fog flowing through layered mountain ranges. | Dawn=#f4b6a6; Sage=#7fa38f; Blue grey=#3b4f63 | Fog drift:0:3:1; Birds:0:1:0.6
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 sky = mix(color1.rgb * 1.05, color3.rgb * 1.25, smoothstep(0.05, 0.55, uv.y));
    vec2 sun = vec2(0.28, 0.17 + 0.03 * sin(time * 0.02));
    sky += vec3(1.0, 0.85, 0.65) * (exp(-length(uv - sun) * 7.0) * 0.4 + wFill(length(uv - sun) - 0.05) * 0.5);
    vec3 col = sky;
    for (int i = 0; i < 6; ++i) {
        float k = float(i) / 5.0;
        float x = uv.x + (mouse.x - 0.5) * 0.08 * k;
        float h = 0.2 - k * 0.56 + wRidge(x * (1.5 + k * 1.1), float(i) * 9.0 + 2.0) * (0.24 - k * 0.07);
        h += 0.012 * vnoise(vec2(x * 90.0, float(i))) * k;
        vec3 rock = mix(mix(color1.rgb, color2.rgb, 0.65), color3.rgb * 0.38, k);
        float m = wFill(uv.y - h);
        col = mix(col, rock, m);
        float fog = fbm(vec2(x * 2.0 + time * 0.02 * param1 * (1.0 + k), uv.y * 6.0 + float(i) * 5.0));
        float band = smoothstep(h - 0.01, h - 0.23, uv.y);
        col = mix(col, mix(color1.rgb * 1.05, vec3(0.92, 0.9, 0.9), 0.35), band * (0.35 + 0.65 * fog) * (0.85 - 0.55 * k) * m);
    }
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        if (k / 7.0 > param2) continue;
        vec2 c = vec2(fract(time * 0.012 + hash11(k) * 0.18) * 2.4 - 1.2 , 0.24 + 0.09 * hash11(k + 4.0) + 0.008 * sin(time + k));
        vec2 q = uv - c;
        float flap = 0.006 * sin(time * 5.0 + k * 2.0);
        float bird = min(wSeg(q, vec2(0.0), vec2(-0.014, flap)), wSeg(q, vec2(0.0), vec2(0.014, flap)));
        col = mix(col, color3.rgb * 0.35, wFill(bird - 0.0012));
    }
    color = vec4(col, 1.0);
}
