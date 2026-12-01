// Last Train Home: a painted summer evening, a level crossing above an invented town.
float boxMask(vec2 p, vec2 center, vec2 size, float px) {
    vec2 d = abs(p - center) - size;
    return smoothstep(px, -px, max(d.x, d.y));
}
float segMask(vec2 p, vec2 a, vec2 b, float w, float px) {
    return smoothstep(px, -px, wSeg(p, a, b) - w);
}

// painted cloud banks with soft bodies and a bright rim towards the sun
vec3 clouds(vec3 col, vec2 uv, vec2 sun, float k, float scale, float height, float tall, float speed) {
    vec2 q = vec2(uv.x * scale + time * speed + k * 13.0, uv.y * scale * 2.6);
    float n = fbm(q) + 0.45 * fbm(q * 2.7 + fbm(q * 1.3) * 1.5) - 0.22;
    float band = exp(-wSq((uv.y - height) / tall));
    float body = smoothstep(0.52, 0.66, n * (0.55 + 0.75 * band)) * smoothstep(0.02, 0.2, band);
    if (body <= 0.0)
        return col;
    vec2 towards = normalize(sun - uv) * 0.022;
    vec2 q2 = vec2((uv.x + towards.x) * scale + time * speed + k * 13.0, (uv.y + towards.y) * scale * 2.6);
    float n2 = fbm(q2) + 0.45 * fbm(q2 * 2.7 + fbm(q2 * 1.3) * 1.5) - 0.22;
    float rim = clamp((n - n2) * 5.0, 0.0, 1.0);
    vec3 shade = mix(color2.rgb * 0.85, color3.rgb * 1.5, smoothstep(0.1, 0.45, uv.y));
    vec3 warm = mix(color1.rgb * 1.18, vec3(1.0, 0.86, 0.72), rim * 0.55);
    vec3 paint = mix(shade, warm, clamp(rim * 1.2 + exp(-length(uv - sun) * 3.2) * 0.6, 0.0, 1.0));
    paint = mix(paint, color1.rgb, smoothstep(0.62, 0.9, n) * 0.22);
    return mix(col, paint, body * 0.92);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float px = 1.2 / iResolution.y;
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    float par = (mouse.x - 0.5) * 1.6;
    float pary = (mouse.y - 0.5) * 0.5;
    vec2 pointer = (mouse * iResolution.xy - 0.5 * iResolution.xy) / iResolution.y;

    // evening sky, sun, first stars
    vec3 col = mix(color1.rgb * 1.04, color2.rgb, smoothstep(-0.14, 0.2, uv.y));
    col = mix(col, color3.rgb, smoothstep(0.1, 0.52, uv.y));
    col += vec3(0.14, 0.05, 0.02) * exp(-wSq((uv.y + 0.07) * 9.0));
    vec2 sunPos = vec2(-0.34 - par * 0.006, -0.035 - pary * 0.006);
    float sunDist = length(uv - sunPos);
    col += color1.rgb * exp(-sunDist * 5.0) * 0.5 + vec3(1.0, 0.7, 0.4) * exp(-sunDist * 17.0) * 0.4;
    float angle = atan(uv.y - sunPos.y, uv.x - sunPos.x + 0.00001);
    col += color1.rgb * smoothstep(0.35, 0.75, vnoise(vec2(angle * 11.0, time * 0.07)) * vnoise(vec2(angle * 23.0, 3.0))) * exp(-sunDist * 3.0) * 0.28;
    col = mix(col, vec3(1.0, 0.92, 0.76), smoothstep(0.056, 0.053, sunDist));
    vec2 g = uv * 62.0;
    vec2 id = floor(g);
    if (hash21(id) > 0.93)
        col += smoothstep(0.1, 0.0, length(fract(g) - 0.25 - 0.5 * hash22(id))) * smoothstep(0.2, 0.46, uv.y)
             * (0.6 + 0.4 * sin(time * 2.0 + hash21(id + 3.0) * 30.0));
    col = clouds(col, uv - vec2(par * 0.004, 0.0), sunPos, 2.0, 2.6, 0.33, 0.12, 0.005);
    col = clouds(col, uv - vec2(par * 0.008, 0.0), sunPos, 0.0, 1.5, 0.12, 0.12, 0.009);
    // a flock heading home
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        float t = fract(time * 0.012 + 0.15);
        vec2 at = vec2(-1.0 + t * 2.0 - 0.035 * abs(k - 3.0), 0.25 + 0.017 * (k - 3.0) + 0.008 * sin(time + k * 2.0));
        vec2 q = (uv - at) / (0.0085 - 0.0004 * abs(k - 3.0));
        float flap = sin(time * 6.0 + k * 1.7) * 0.5;
        float wing = abs(q.y - abs(q.x) * flap + q.x * q.x * 0.35);
        col = mix(col, color3.rgb * 0.45, (1.0 - smoothstep(0.1, 0.35, wing)) * (1.0 - smoothstep(0.75, 1.0, abs(q.x))));
    }

    // mountains fading into the haze
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        float x = uv.x - par * (0.006 + 0.006 * k);
        float ridge = -0.045 - 0.055 * k + 0.095 * (fbm(vec2(x * (1.7 + k), 5.0 + k * 9.0)) - 0.42);
        vec3 tone = mix(mix(color2.rgb, color1.rgb, 0.38), mix(color2.rgb, color3.rgb, 0.35), k);
        tone += color1.rgb * exp(-abs(uv.y - ridge) * 90.0) * 0.18 * exp(-abs(uv.x - sunPos.x) * 2.0);
        tone = mix(tone, color1.rgb * 0.85, smoothstep(0.1, 0.0, uv.y - ridge + 0.1) * 0.35);
        col = mix(col, tone, smoothstep(px, -px, uv.y - ridge));
    }

    // three layers of the town with roofs, water tanks, antennae and lit windows
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float x = uv.x - par * (0.014 + k * 0.012);
        float width = 0.032 + k * 0.016;
        float column = floor(x / width);
        float h = hash11(column * 1.31 + k * 40.0);
        float top = -0.1 - k * 0.05 + h * h * (0.14 - k * 0.025);
        float inside = fract(x / width);
        float kind = hash11(column * 7.7 + k);
        float roof = top + (kind < 0.35 ? max(0.0, 0.45 - abs(inside - 0.52)) * width * 0.9 : 0.0);
        vec3 wall = mix(mix(color2.rgb, color1.rgb, 0.28) * 0.7, color3.rgb * 0.5, k * 0.4 + 0.1);
        wall *= 0.9 + 0.2 * hash11(column + k * 3.0);
        if (uv.y < roof && inside > 0.035) {
            col = wall;
            if (uv.y > top - 0.004)
                col = wall * (kind < 0.35 ? 0.72 : 1.25) + color1.rgb * 0.05;
            col += color1.rgb * 0.16 * smoothstep(0.12, 0.035, inside) * (1.0 - k * 0.25);
            vec2 w = vec2(inside * (3.0 + k), (top - uv.y) * (82.0 - k * 14.0));
            vec2 cell = floor(w);
            float roll = hash21(cell + vec2(column * 7.0, k * 19.0));
            float lit = step(1.0 - 0.2 * param2, roll * 0.85 + 0.15 * hash21(cell + floor(time * 0.07 + roll * 5.0)));
            float pane = step(0.24, fract(w.x)) * step(fract(w.x), 0.84) * step(0.35, fract(w.y)) * step(fract(w.y), 0.88) * step(0.7, w.y);
            col = mix(col, wall * 0.7, pane * (1.0 - lit));
            vec3 lamp = mix(vec3(1.0, 0.74, 0.4), vec3(0.75, 0.9, 1.0), step(0.88, hash21(cell + column)));
            col = mix(col, lamp * (0.75 + k * 0.13), pane * lit);
        }
        // roof furniture
        if (kind > 0.8 && abs(inside - 0.5) < 0.22 && uv.y >= top && uv.y < top + 0.016)
            col = wall * 0.85;
        if (kind > 0.55 && kind < 0.68)
            col = mix(col, wall * 0.6, (1.0 - smoothstep(px * 0.5, px * 1.5, abs(inside - 0.3) * width)) * step(top, uv.y) * step(uv.y, top + 0.04));
        col += color1.rgb * exp(-abs(uv.y + 0.19 + k * 0.03) * 38.0) * 0.035;
    }

    // embankment
    float deck = -0.255 - pary * 0.01;
    if (uv.y < deck) {
        col = color3.rgb * (0.2 + 0.12 * smoothstep(deck - 0.18, deck, uv.y)) * (0.8 + 0.4 * vnoise(uv * vec2(34.0, 70.0)));
        col += color1.rgb * 0.1 * exp(-(deck - uv.y) * 60.0);
    }

    // train: passes once per cycle
    float cycle = 26.0 / max(param1, 0.05);
    float progress = fract((time - 23.0) / cycle + 0.5);
    float head = (progress - 0.5) * cycle * 0.34 * max(param1, 0.05) + 0.55;
    float along = head - uv.x;
    if (along > -0.02 && along < 1.45 && uv.y > deck - 0.002 && uv.y < deck + 0.12) {
        float y = uv.y - deck;
        float car = fract(along / 0.34);
        float num = floor(along / 0.34);
        float nose = num < 0.5 ? smoothstep(0.0, 0.2, car) : 1.0;
        float roofLine = 0.083 - (1.0 - nose) * 0.035;
        float body = step(0.022, car) * step(0.0, along) * step(along, 1.36) * step(0.012, y) * step(y, roofLine);
        vec3 shell = mix(vec3(0.82, 0.78, 0.72), color2.rgb, 0.45) * (0.45 + 0.5 * smoothstep(0.08, 0.012, y) * 0.3 + 0.25);
        shell = mix(shell, color1.rgb * 1.05, boxMask(vec2(0.0, y), vec2(0.0, 0.026), vec2(1.0, 0.0045), px));
        shell += color1.rgb * smoothstep(roofLine - 0.01, roofLine, y) * 0.35;
        col = mix(col, shell, body);
        float slot = car * 7.0;
        float window = step(0.18, fract(slot)) * step(fract(slot), 0.9) * step(0.1, car) * step(car, 0.96)
                     * step(0.038, y) * step(y, 0.068) * body;
        vec3 glass = vec3(1.0, 0.87, 0.58) * (0.85 + 0.25 * smoothstep(0.04, 0.068, y));
        // heads of the passengers and the hand rails
        float seat = floor(slot) + num * 7.0;
        vec2 headAt = vec2((fract(slot) - 0.35 - 0.35 * hash11(seat)) * 0.34 / 7.0, y - 0.046);
        float person = step(0.45, hash11(seat + 9.0)) * max(smoothstep(px, -px, length(headAt) - 0.0065),
                       boxMask(headAt, vec2(0.0, -0.01), vec2(0.0085, 0.006), px));
        glass = mix(glass, color3.rgb * 0.7, person);
        glass *= 1.0 - 0.25 * step(abs(fract(slot) - 0.54), 0.02);
        col = mix(col, glass, window);
        float door = step(abs(car - 0.5), 0.035) * step(0.014, y) * step(y, 0.07) * body;
        col = mix(col, col * 0.72, door * step(0.006, abs(car - 0.5)) * (1.0 - window));
        // wheels
        float bogie = min(abs(car - 0.2), abs(car - 0.8)) * 0.34;
        float wheel = min(length(vec2(bogie - 0.016, y - 0.007)), length(vec2(bogie + 0.016, y - 0.007)));
        col = mix(col, vec3(0.012, 0.01, 0.025), max(smoothstep(px, -px, wheel - 0.0085), boxMask(vec2(bogie, y), vec2(0.0, 0.011), vec2(0.036, 0.004), px)) * step(0.0, along) * step(along, 1.36));
        // pantograph
        if (mod(num, 2.0) > 0.5) {
            float cx = (car - 0.5) * 0.34;
            col = mix(col, vec3(0.03, 0.02, 0.05), max(segMask(vec2(cx, y), vec2(-0.014, 0.083), vec2(0.008, 0.101), 0.0012, px),
                                                      segMask(vec2(cx, y), vec2(0.008, 0.101), vec2(-0.012, 0.117), 0.0012, px)));
        }
    }
    // light spilling from the windows onto the bank, and the headlight
    float lit_ = smoothstep(-0.05, 0.1, along) * smoothstep(1.45, 1.2, along);
    col += vec3(1.0, 0.76, 0.45) * exp(-abs(uv.y - deck - 0.05) * 26.0) * lit_ * 0.1;
    col += vec3(1.0, 0.72, 0.4) * step(uv.y, deck) * exp(-(deck - uv.y) * 34.0) * lit_ * (0.2 + 0.2 * step(0.4, fract(along / 0.34 * 7.0)));
    vec2 lampAt = uv - vec2(head + 0.004, deck + 0.026);
    col += vec3(1.0, 0.95, 0.8) * (exp(-dot(lampAt, lampAt) * 26000.0) + step(0.0, lampAt.x) * exp(-abs(lampAt.y) * 55.0 / (0.3 + max(lampAt.x, 0.0) * 4.0)) * exp(-max(lampAt.x, 0.0) * 6.0) * 0.28) * step(-0.8, head) * step(head, 1.1);
    // rails
    col = mix(col, color1.rgb * 0.55, boxMask(uv, vec2(uv.x, deck), vec2(2.0, 0.0018), px));
    col = mix(col, color3.rgb * 0.3, boxMask(vec2(fract(uv.x * 38.0) - 0.5, uv.y), vec2(0.0, deck - 0.006), vec2(0.22, 0.003), px));

    // poles, insulators and sagging wires
    vec3 dark = vec3(0.018, 0.014, 0.035);
    float q = uv.x - par * 0.055;
    float span = 0.62;
    float local = fract((q + 0.17) / span);
    float poleDist = min(local, 1.0 - local) * span;
    col = mix(col, dark, smoothstep(0.0048 + px, 0.0048 - px, poleDist) * step(uv.y, 0.2));
    col += color1.rgb * 0.22 * smoothstep(px * 2.0, 0.0, abs(poleDist - 0.0042)) * step(uv.y, 0.2) * step(deck, uv.y) * step(local, 0.5);
    col = mix(col, dark, boxMask(vec2(poleDist, uv.y), vec2(0.0, 0.172), vec2(0.034, 0.0028), px));
    col = mix(col, dark, boxMask(vec2(poleDist, uv.y), vec2(0.0, 0.148), vec2(0.025, 0.0022), px));
    col = mix(col, dark, smoothstep(px, -px, length(vec2(poleDist - 0.03, uv.y - 0.178)) - 0.0042));
    float sag = 4.0 * local * (1.0 - local);
    float sway = 0.002 * sin(time * 0.7 + q * 4.0) * sag;
    for (int i = 0; i < 4; ++i) {
        float wire = 0.19 - float(i) * 0.018 - sag * (0.035 + float(i) * 0.008) + sway;
        col = mix(col, dark, smoothstep(px * 1.3, 0.0, abs(uv.y - wire)) * 0.85);
    }

    // level crossing: the barrier lowers when the train is near, lamps blink
    vec2 c = uv - vec2(0.56 + par * -0.07, -0.285 - pary * 0.025);
    float coming = smoothstep(-1.6, -1.1, head) * (1.0 - smoothstep(1.9, 2.4, head));
    vec3 post = color2.rgb * 0.55;
    col = mix(col, post, boxMask(c, vec2(0.0, -0.045), vec2(0.0068, 0.17), px));
    float lift = (1.0 - coming) * 1.35;
    vec2 pivot = c - vec2(0.0, -0.085);
    vec2 turned = mat2(cos(lift), sin(lift), -sin(lift), cos(lift)) * pivot;
    float arm = boxMask(turned, vec2(-0.21, 0.0), vec2(0.21, 0.0085), px);
    col = mix(col, fract(turned.x * 15.0) > 0.5 ? vec3(0.95, 0.76, 0.22) : vec3(0.12, 0.08, 0.12), arm);
    vec2 sign_ = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (c - vec2(0.0, 0.14));
    col = mix(col, vec3(0.95, 0.76, 0.22), max(boxMask(sign_, vec2(0.0), vec2(0.048, 0.0065), px),
                                              boxMask(sign_, vec2(0.0), vec2(0.0065, 0.048), px)));
    col = mix(col, post, boxMask(c, vec2(0.0, 0.055), vec2(0.046, 0.006), px));
    float blink = step(0.5, fract(time * 0.9));
    for (int i = 0; i < 2; ++i) {
        float side = i == 0 ? -1.0 : 1.0;
        float d = length(c - vec2(side * 0.042, 0.055));
        float on = (i == 0 ? blink : 1.0 - blink) * step(0.5, coming);
        col = mix(col, dark, smoothstep(0.025 + px, 0.025 - px, d));
        col = mix(col, mix(vec3(0.2, 0.02, 0.03), vec3(1.0, 0.18, 0.12), on), smoothstep(0.018 + px, 0.018 - px, d));
        col += vec3(1.0, 0.12, 0.08) * on * exp(-d * 28.0) * 0.45;
    }

    // layers of grass swaying, bent away by the pointer
    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float x = uv.x - par * (0.06 + 0.035 * k);
        float bend = exp(-wSq((uv.x - pointer.x) * 9.0)) * exp(-wSq((pointer.y + 0.42) * 5.0)) * touch;
        float wind = sin(time * (1.1 + 0.2 * k) + x * (9.0 + k * 3.0)) * 0.6 + bend * 3.5 * sign(uv.x - pointer.x + 0.0001);
        float height = max(uv.y + 0.5, 0.0);
        float blade = vnoise(vec2((x - wind * height * height * 0.35) * (150.0 - 35.0 * k), 2.0 + k * 7.0));
        float grass = -0.418 - k * 0.032 + 0.03 * vnoise(vec2(x * 5.0, 8.0 + k)) + 0.058 * blade * blade * blade - bend * 0.012;
        vec3 tone = mix(color3.rgb * 0.42, dark * 0.65, k * 0.5);
        tone += color1.rgb * 0.16 * smoothstep(0.014, 0.0, grass - uv.y) * (1.0 - k * 0.35);
        col = mix(col, tone, smoothstep(px * 2.0, -px * 2.0, uv.y - grass));
    }
    // fireflies waking up in the grass; a few follow the pointer
    for (int i = 0; i < 22; ++i) {
        float k = float(i);
        vec2 at = vec2((hash11(k * 3.1) - 0.5) * 1.9 + 0.04 * sin(time * (0.2 + hash11(k) * 0.3) + k),
                       -0.43 + 0.13 * hash11(k + 5.0) + 0.025 * sin(time * (0.4 + hash11(k + 2.0) * 0.4) + k * 2.0));
        if (i < 7)
            at = mix(at, pointer + 0.05 * vec2(sin(time * 0.9 + k * 2.0), cos(time * 0.7 + k * 3.0)), touch);
        vec2 d = uv - at;
        float on = smoothstep(0.1, 0.9, sin(time * (0.8 + hash11(k + 9.0)) + k * 4.0));
        col += vec3(1.0, 0.85, 0.4) * (exp(-dot(d, d) * 90000.0) + 0.16 * exp(-dot(d, d) * 3500.0)) * on;
    }
    // paper grain
    col *= 0.975 + 0.05 * vnoise(fragCoord * 0.6);
    col *= 1.0 - 0.22 * dot(uv * 0.65, uv * 0.65);
    color = vec4(col, 1.0);
}
