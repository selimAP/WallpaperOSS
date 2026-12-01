// Spinning Vinyl: room rendered by tools/scenes/interiors.py, the record turns live.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: record (0.5) and lights, b: window

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// steam curling upwards from a point
float steam(vec2 p, vec2 from, float tall, float seed) {
    vec2 d = p - from;
    float h = -d.y / tall;
    if (h < 0.0 || h > 1.0 || abs(d.x) > tall * 0.55)
        return 0.0;
    float sway = (fbm(vec2(h * 2.6 - time * 0.34, seed)) - 0.47) * h * tall * 0.8;
    float wide = tall * (0.045 + h * 0.2);
    float x = (d.x - sway) / wide;
    float wisp = fbm(vec2(x * 1.3 + seed, h * 5.0 - time * 0.62));
    return exp(-x * x * 1.7) * smoothstep(0.34, 0.72, wisp) * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.45, 1.0, h));
}

// warm dust hanging in the lamp light
float motes(vec2 p, float seed, vec2 flow) {
    vec2 g = p * 24.0 + flow * time;
    g.x += sin(g.y * 0.7 + time * 0.3 + seed) * 0.35;
    vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id + seed);
    return exp(-dot(f, f) * 260.0) * step(0.75, hash21(id + seed * 3.0));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.008, 0.005) * (nearness - 0.4);
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float window_ = smoothstep(0.5, 1.0, aux.b);
    float close = exp(-dot(p - m, p - m) * 14.0) * touch;
    vec3 col = texture(tex0, uv).rgb;
    float bass = (audioBand(0) + audioBand(1) + audioBand(2)) / 3.0;
    // the picture of the disc is mapped back onto the flat record, turned, and drawn again
    vec2 c = vec2(0.4421, 0.6718), ax = vec2(0.1157, 0.0071), ay = vec2(0.0143, -0.0957);
    vec2 d = uv - c;
    vec2 by = ay - 0.12 * d;
    float det = ax.x * by.y - by.x * ax.y;
    vec2 disc = vec2(d.x * by.y - by.x * d.y, ax.x * d.y - d.x * ax.y) / det;
    float r = length(disc);
    float record = smoothstep(0.25, 0.4, aux.g) * (1.0 - smoothstep(0.65, 0.8, aux.g)) * step(r, 1.04);
    if (record > 0.0) {
        float turn = time * 3.49 * param1; // 33 turns a minute
        vec2 t = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * disc;
        float label = 1.0 - smoothstep(0.325, 0.345, r);
        // printed rings and bars on the label
        float angle = atan(t.y, t.x + 0.00001);
        float print_ = step(abs(r - 0.27), 0.006) + step(abs(r - 0.1), 0.004)
                     + step(abs(t.y - 0.17), 0.016) * step(abs(t.x), 0.15) + step(abs(t.y + 0.17), 0.009) * step(abs(t.x), 0.11)
                     + step(abs(r - 0.22), 0.012) * step(abs(angle - 2.5), 0.35);
        col = mix(col, col * 0.4 + vec3(0.5, 0.42, 0.3) * dot(col, vec3(0.4)) * 1.8, clamp(print_, 0.0, 1.0) * label * record * step(0.05, r));
        // grooves, dust specks and the changing sheen of the turning vinyl
        float groove = vnoise(vec2(r * 190.0, angle * 1.5)) - 0.5;
        float bands = step(0.9, vnoise(vec2(r * 17.0, 3.0))) * 0.5;
        float speck = step(0.985, hash21(floor(t * 48.0))) * exp(-dot(fract(t * 48.0) - 0.5, fract(t * 48.0) - 0.5) * 14.0);
        float sheen = pow(abs(cos(atan(disc.y, disc.x + 0.00001) - 0.75 - sin(turn) * 0.02)), 24.0);
        float vinyl = (1.0 - label) * smoothstep(1.02, 0.97, r) * record;
        col += vec3(0.75, 0.62, 0.52) * vinyl * sheen * (0.055 + groove * 0.09 + bands * 0.05) * (1.0 + bass * 1.5);
        col += vec3(0.5, 0.45, 0.4) * vinyl * speck * (0.12 + sheen * 0.3);
        col += vec3(0.8, 0.6, 0.45) * vinyl * max(groove, 0.0) * 0.025;
    }
    // the city outside twinkles with the music
    if (window_ > 0.0) {
        float lit = smoothstep(0.4, 0.85, dot(col, vec3(0.333)));
        col *= 1.0 + window_ * lit * ((vnoise(uv * vec2(190.0, 110.0) + vec2(time * 1.6, -time)) * 2.0 - 1.0) * 0.35 + bass * 0.45);
        vec2 q = vec2((p.x + p.y * 0.12) * 90.0, p.y * 9.0 - time * 7.0);
        q.y += hash11(floor(q.x)) * 17.0;
        col += vec3(0.5, 0.55, 0.7) * (1.0 - smoothstep(0.04, 0.18, abs(fract(q.x) - 0.5))) * step(0.84, hash21(floor(q)))
               * smoothstep(0.0, 0.5, fract(q.y)) * (1.0 - smoothstep(0.6, 0.9, fract(q.y))) * window_ * 0.2;
    }
    float lamp = exp(-dot(p - vec2(0.16, 0.33), p - vec2(0.16, 0.33)) * 5.0);
    col *= 1.0 + lamp * (vnoise(vec2(time * 6.0, 1.0)) - 0.5) * 0.07 + bass * 0.12 * (1.0 - window_);
    col += col * vec3(1.0, 0.7, 0.42) * close * 1.1;
    // notes of light rising with the bass
    for (int i = 0; i < 14; ++i) {
        float fi = float(i);
        float life = fract(time * (0.07 + 0.05 * hash11(fi)) + hash11(fi + 7.0));
        vec2 at = vec2(0.78 + (hash11(fi + 3.0) - 0.5) * 0.45 + sin(life * 7.0 + fi) * 0.03, 0.66 - life * 0.42);
        vec2 e = p - at;
        float level = audioBand(i);
        col += vec3(1.0, 0.68, 0.35) * exp(-dot(e, e) * 24000.0) * sin(life * 3.14159) * (0.15 + level * 1.6) * param2;
    }
    col = mix(col, vec3(0.75, 0.66, 0.56), steam(p, vec2(0.15, 0.71), 0.28, 7.0) * 0.32 * param2);
    col += vec3(1.0, 0.75, 0.48) * motes(p, 4.0, vec2(0.1, -0.05)) * (lamp + close) * 0.5;
    fragColor = vec4(col, 1.0);
}
