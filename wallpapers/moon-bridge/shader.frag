//! Moon Bridge | An arched bridge and its reflection under a huge moon. | Moon=#ffe9c2; Water=#1d3b5c; Night=#101433 | Ripples:0:2:1; Mist:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float line = -0.12;
    bool water = uv.y < line;
    vec2 p = uv;
    if (water) {
        p.y = 2.0 * line - uv.y;
        float far = line - uv.y;
        p.x += (sin(far * 190.0 - time * 1.6 + vnoise(uv * vec2(8.0, 30.0)) * 4.0)) * 0.012 * param1 * smoothstep(0.0, 0.25, far);
    }
    vec3 col = mix(color2.rgb * 1.2, color3.rgb * 0.7, smoothstep(line, 0.45, p.y)) + wStars(p, 42.0, 0.12);
    vec2 moon = vec2((mouse.x - 0.5) * -0.04, 0.12);
    float md = length(p - moon);
    col = mix(col, color1.rgb * (0.82 + 0.25 * fbm((p - moon) * 14.0 + 3.0)), wFill(md - 0.23));
    col += color1.rgb * exp(-max(md - 0.23, 0.0) * 9.0) * 0.28 * step(0.23, md);
    vec3 dark = color3.rgb * 0.18;
    col = mix(col, color3.rgb * 0.5, wFill(p.y - line - 0.02 - 0.09 * wRidge(p.x * 3.0, 3.0) * smoothstep(0.25, 0.8, abs(p.x))));
    float top = line + 0.17 * (1.0 - wSq(p.x / 0.62));
    float under = line + 0.125 * (1.0 - wSq(p.x / 0.38));
    float deck = max(p.y - top, max(under - p.y, abs(p.x) - 0.66));
    col = mix(col, dark, wFill(deck));
    col = mix(col, dark, wFill(abs(p.y - top - 0.045) - 0.004) * step(abs(p.x), 0.6));
    float post = abs(fract(p.x * 13.0 + 0.5) - 0.5) / 13.0;
    col = mix(col, dark, wFill(max(post - 0.004, max(p.y - top - 0.055, top - p.y))) * step(abs(p.x), 0.6));
    for (int i = -1; i <= 1; i += 2) {
        vec2 c = vec2(float(i) * 0.62, line + 0.1);
        col = mix(col, dark, wFill(wSeg(p, vec2(c.x, line), c) - 0.007));
        float d = length(p - c - vec2(0.0, 0.018));
        col += vec3(1.0, 0.55, 0.25) * (wFill(d - 0.017) + exp(-d * 28.0) * 0.4) * (0.92 + 0.08 * sin(time * 5.0 + float(i)));
    }
    float figure = min(wBox(p - vec2(-0.09, top + 0.032), vec2(0.008, 0.028)) - 0.006, length(p - vec2(-0.09, top + 0.078)) - 0.012);
    col = mix(col, dark, wFill(figure));
    if (water) {
        col = col * 0.55 + color2.rgb * 0.18;
        col += color1.rgb * 0.12 * smoothstep(0.65, 0.95, vnoise(vec2(uv.x * 14.0 + time * 0.1, uv.y * 120.0))) * exp(-abs(uv.x) * 3.0);
    }
    float mist = fbm(vec2(uv.x * 2.2 - time * 0.025, uv.y * 11.0));
    col = mix(col, mix(color2.rgb, color1.rgb, 0.35), smoothstep(0.4, 0.85, mist) * exp(-abs(uv.y - line + 0.02) * 12.0) * 0.55 * param2);
    // overhanging branch
    vec2 b = uv - vec2(-0.95, 0.43);
    float branch = wSeg(b, vec2(0.0), vec2(0.35, -0.06 + 0.006 * sin(time * 0.6))) - 0.008;
    float leaves = max(wBox(b - vec2(0.2, -0.07), vec2(0.24, 0.06)), 0.55 - fbm(b * 24.0 + vec2(sin(time * 0.5) * 0.2, 0.0)));
    col = mix(col, vec3(0.006, 0.01, 0.025), wFill(min(branch, leaves * 0.3)));
    color = vec4(col, 1.0);
}
