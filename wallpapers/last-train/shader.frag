// Last Train Home: a summer evening, a level crossing above an invented city.
float boxMask(vec2 p, vec2 center, vec2 size, float px) {
    vec2 d = abs(p - center) - size;
    return smoothstep(px, -px, max(d.x, d.y));
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float px = 1.2 / iResolution.y;
    float par = mouse.x - 0.5;

    // evening sky with thin clouds
    vec3 col = mix(color1.rgb, color2.rgb, smoothstep(-0.12, 0.2, uv.y));
    col = mix(col, color3.rgb, smoothstep(0.12, 0.52, uv.y));
    vec2 sunPos = vec2(-0.34 - par * 0.01, -0.045);
    float sunDist = length(uv - sunPos);
    col += color1.rgb * exp(-sunDist * 5.0) * 0.55;
    col = mix(col, vec3(1.0, 0.9, 0.72), smoothstep(0.055, 0.052, sunDist));
    float cloud = smoothstep(0.52, 0.85, fbm(vec2(uv.x * 1.8 + time * 0.006, uv.y * 12.0)));
    col = mix(col, mix(color1.rgb * 1.1, color2.rgb, smoothstep(0.0, 0.35, uv.y)), cloud * smoothstep(0.0, 0.1, uv.y) * 0.65);
    vec2 g = uv * 60.0;
    vec2 id = floor(g);
    if (hash21(id) > 0.95)
        col += smoothstep(0.1, 0.0, length(fract(g) - 0.25 - 0.5 * hash22(id))) * smoothstep(0.22, 0.45, uv.y)
             * (0.6 + 0.4 * sin(time * 2.0 + hash21(id + 3.0) * 30.0));

    // two layers of city blocks
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        float x = uv.x + par * (0.015 + k * 0.025);
        float width = 0.038 + k * 0.018;
        float column = floor(x / width);
        float h = hash11(column * 1.31 + k * 40.0);
        float top = -0.09 - k * 0.075 + h * h * (0.17 - k * 0.04);
        float inside = fract(x / width);
        if (uv.y < top && inside > 0.04) {
            col = mix(mix(color2.rgb, color1.rgb, 0.25) * 0.55, color3.rgb * 0.55, k * 0.75 + 0.1);
            vec2 w = vec2(inside * (4.0 + k), (top - uv.y) * (75.0 - k * 15.0));
            vec2 cell = floor(w);
            float lit = step(1.0 - 0.22 * param2, hash21(cell + vec2(column * 7.0, k * 19.0)));
            float pane = step(0.25, fract(w.x)) * step(0.35, fract(w.y)) * step(0.8, w.y);
            col += vec3(1.0, 0.76, 0.42) * lit * pane * (0.45 + k * 0.25);
        }
    }

    // embankment
    float deck = -0.255;
    if (uv.y < deck)
        col = color3.rgb * 0.28 * (0.8 + 0.4 * vnoise(uv * vec2(30.0, 60.0)));

    // train: passes once per cycle
    float cycle = 26.0 / max(param1, 0.05);
    float progress = fract((time - 23.0) / cycle + 0.5);
    float head = (progress - 0.5) * cycle * 0.34 * max(param1, 0.05) + 0.55;
    float along = head - uv.x;
    if (along > 0.0 && along < 1.25 && uv.y > deck && uv.y < deck + 0.09) {
        float car = fract(along / 0.31);
        float body = step(0.025, car) * step(deck + 0.012, uv.y) * step(uv.y, deck + 0.082);
        col = mix(col, color3.rgb * 0.45, body);
        float window = step(0.16, fract(car * 6.0)) * step(0.09, car) * step(car, 0.95)
                     * step(deck + 0.04, uv.y) * step(uv.y, deck + 0.066);
        col = mix(col, vec3(1.0, 0.86, 0.55), window * body);
        col = mix(col, color1.rgb * 0.8, body * boxMask(uv, vec2(uv.x, deck + 0.027), vec2(1.0, 0.003), px));
        col = mix(col, vec3(0.01), step(uv.y, deck + 0.012) * step(0.6, abs(fract(car * 3.0) - 0.5) * 2.0));
    }
    col += vec3(1.0, 0.8, 0.5) * exp(-abs(uv.y - deck - 0.045) * 30.0) * smoothstep(-0.1, 0.1, along)
         * smoothstep(1.35, 1.1, along) * 0.12;

    // rails
    col = mix(col, color1.rgb * 0.5, boxMask(uv, vec2(uv.x, deck), vec2(2.0, 0.0018), px));

    // poles and sagging wires
    vec3 dark = vec3(0.018, 0.014, 0.035);
    float q = uv.x + par * 0.07;
    float span = 0.62;
    float local = fract((q + 0.17) / span);
    float poleDist = min(local, 1.0 - local) * span;
    col = mix(col, dark, smoothstep(0.0045 + px, 0.0045 - px, poleDist) * step(uv.y, 0.2));
    col = mix(col, dark, boxMask(vec2(poleDist, uv.y), vec2(0.0, 0.172), vec2(0.034, 0.0028), px));
    float sag = 4.0 * local * (1.0 - local);
    float sway = 0.002 * sin(time * 0.7 + q * 4.0) * sag;
    for (int i = 0; i < 3; ++i) {
        float wire = 0.19 - float(i) * 0.018 - sag * (0.035 + float(i) * 0.008) + sway;
        col = mix(col, dark, smoothstep(px * 1.4, 0.0, abs(uv.y - wire)) * 0.85);
    }

    // level crossing in front of the embankment: striped barrier and two alternating lamps
    col += color1.rgb * 0.07 * exp(-abs(uv.y - deck + 0.045) * 28.0);
    vec2 c = uv - vec2(0.56 - par * 0.08, -0.285);
    vec3 post = color2.rgb * 0.55;
    col = mix(col, post, boxMask(c, vec2(0.0, -0.045), vec2(0.0065, 0.17), px));
    float arm = boxMask(c, vec2(-0.21, -0.085), vec2(0.21, 0.0085), px);
    col = mix(col, fract(c.x * 15.0) > 0.5 ? vec3(0.95, 0.76, 0.22) : vec3(0.12, 0.08, 0.12), arm);
    vec2 sign = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (c - vec2(0.0, 0.14));
    col = mix(col, vec3(0.95, 0.76, 0.22), max(boxMask(sign, vec2(0.0), vec2(0.048, 0.0065), px),
                                              boxMask(sign, vec2(0.0), vec2(0.0065, 0.048), px)));
    col = mix(col, post, boxMask(c, vec2(0.0, 0.055), vec2(0.046, 0.006), px));
    float blink = step(0.5, fract(time * 0.9));
    for (int i = 0; i < 2; ++i) {
        float side = i == 0 ? -1.0 : 1.0;
        float d = length(c - vec2(side * 0.042, 0.055));
        float on = i == 0 ? blink : 1.0 - blink;
        col = mix(col, dark, smoothstep(0.025 + px, 0.025 - px, d));
        col = mix(col, mix(vec3(0.2, 0.02, 0.03), vec3(1.0, 0.18, 0.12), on), smoothstep(0.018 + px, 0.018 - px, d));
        col += vec3(1.0, 0.12, 0.08) * on * exp(-d * 28.0) * 0.45;
    }

    // grass in the foreground
    float blade = vnoise(vec2(uv.x * 140.0 + sin(time * 1.1 + uv.x * 9.0) * 0.8, 2.0));
    float grass = -0.44 + 0.03 * vnoise(vec2(uv.x * 5.0, 8.0)) + 0.045 * blade * blade;
    col = mix(col, dark * 0.7, smoothstep(px * 2.0, -px * 2.0, uv.y - grass));
    color = vec4(col, 1.0);
}
