// Synthwave: retro sunset, wireframe mountains and a scrolling neon grid.
float ridge(float x) {
    float m = vnoise(vec2(x * 3.0, 4.0)) * 0.65 + vnoise(vec2(x * 9.0, 9.0)) * 0.35;
    return m * 0.30 * smoothstep(0.18, 0.75, abs(x));
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    uv.x += (mouse.x - 0.5) * 0.04;
    float px = 1.5 / iResolution.y;
    float horizon = -0.08;
    vec3 col;

    if (uv.y > horizon) {
        float h = uv.y - horizon;
        col = mix(color2.rgb * 0.55, vec3(0.025, 0.008, 0.08), smoothstep(0.0, 0.55, h));

        vec2 g = uv * 55.0;
        vec2 id = floor(g);
        if (hash21(id) > 0.965) {
            float tw = 0.6 + 0.4 * sin(time * (1.0 + 3.0 * hash21(id + 5.0)) + hash21(id) * 40.0);
            col += smoothstep(0.12, 0.0, length(fract(g) - 0.3 - 0.4 * hash22(id))) * tw * smoothstep(0.1, 0.4, h);
        }

        vec2 s = uv - vec2(0.0, 0.14);
        float d = length(s);
        float radius = 0.25;
        float sun = smoothstep(radius, radius - px * 2.0, d);
        float stripe = fract((s.y - time * 0.02) * 24.0);
        float cut = smoothstep(0.02, -0.2, s.y);
        sun *= 1.0 - cut * step(stripe, 0.12 + 0.45 * smoothstep(0.0, -0.22, s.y));
        vec3 sunColor = mix(color2.rgb, color1.rgb, smoothstep(-0.2, 0.22, s.y));
        col = mix(col, sunColor, sun);
        col += color2.rgb * exp(-max(d - radius, 0.0) * 7.0) * 0.35 * param2;

        float r = ridge(uv.x);
        if (h < r) {
            col = vec3(0.025, 0.006, 0.06);
            vec2 w = vec2(uv.x * 30.0 + h * 40.0, h * 45.0);
            vec2 f = abs(fract(w) - 0.5);
            float wire = smoothstep(0.09, 0.0, 0.5 - max(f.x, f.y));
            col += color3.rgb * wire * 0.22;
        }
        col += color3.rgb * smoothstep(px * 2.5, 0.0, abs(h - r)) * step(0.002, r) * 0.9;
    } else {
        float dy = horizon - uv.y;
        float z = 0.18 / (dy + 0.004);
        vec2 g = vec2(uv.x * z * 5.0, z * 3.0 + time * param1 * 2.0);
        vec2 f = abs(fract(g) - 0.5);
        vec2 width = vec2(z * 5.0, z * z * 17.0) * px;
        vec2 line = smoothstep(width * 1.5 + 0.015, vec2(0.0), 0.5 - f);
        float grid = max(line.x, line.y * clamp(1.4 - width.y, 0.0, 1.0));
        col = mix(vec3(0.03, 0.005, 0.07), vec3(0.09, 0.01, 0.13), smoothstep(0.4, 0.0, dy));
        col += color3.rgb * grid * smoothstep(0.0, 0.09, dy);
        col += color2.rgb * exp(-abs(uv.x) * 7.0) * exp(-dy * 5.0) * 0.35 * param2 * (0.7 + 0.3 * sin(z * 12.0 + time * 3.0));
    }
    col += color2.rgb * exp(-abs(uv.y - horizon) * 38.0) * 0.8 * param2;
    col *= 1.0 - 0.25 * dot(uv * 0.7, uv * 0.7);
    color = vec4(col, 1.0);
}
