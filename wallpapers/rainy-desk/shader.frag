// Rainy Study Desk: room rendered by tools/scenes/interiors.py, brought to life.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lights, b: window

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
    if (window_ > 0.0) {
        // rain on the pane: the glass fogs, drops grow and run, the pointer wipes it clear
        float wet = param1;
        float clear_ = exp(-dot(p - m, p - m) * 45.0) * touch;
        float fog = clamp((0.35 + 0.5 * fbm(p * 3.0 + 2.0)) * wet * (1.0 - clear_), 0.0, 0.92);
        vec3 soft = texture(tex0, uv, 3.2).rgb;

        // running drops: one per narrow lane, creeping, stopping and slipping on
        float lane = floor(p.x * 24.0);
        float h = hash11(lane * 1.37 + 3.0);
        float run = fract(time * (0.028 + 0.035 * hash11(lane + 8.0)) + h * 7.0) * 1.7 * 14.0;
        float head = (floor(run) + smoothstep(0.45, 1.0, fract(run))) / 14.0 * 0.78 - 0.1;
        float wander = (vnoise(vec2(p.y * 26.0, lane)) - 0.5) * 0.011 + (vnoise(vec2(p.y * 90.0, lane + 4.0)) - 0.5) * 0.0025;
        float x = p.x - (lane + 0.5 + (hash11(lane + 1.0) - 0.5) * 0.4) / 24.0 - wander;
        float running = step(h, 0.5 * wet + 0.05);
        float behind = head - p.y;
        float track = running * exp(-x * x * 120000.0) * step(0.0, behind) * (1.0 - smoothstep(0.04, 0.3, behind));
        fog *= 1.0 - 0.85 * track;
        vec3 glass = mix(col, soft * 1.04 + vec3(0.01, 0.014, 0.02), fog * 0.85);

        // what a drop shows: the view outside, upside down and gathered, with a dark lower rim
        vec2 lens = vec2(0.0);
        float cover = 0.0, rim = 0.0, glint = 0.0;
        // fine mist of droplets in three sizes; they settle and vanish slowly
        for (int layer = 0; layer < 3; ++layer) {
            float fl = float(layer);
            float cells = 150.0 - fl * 50.0;
            vec2 g = p * cells + fl * 17.3;
            vec2 id = floor(g);
            // on small screens the finest drops would only be dark dots
            if (hash21(id + 5.0 + fl) > (0.2 - fl * 0.05) * wet || cells * 3.5 > resolution.y)
                continue;
            vec2 f = fract(g) - 0.3 - 0.4 * hash22(id + fl * 31.0);
            float life = fract(time * (0.012 + 0.02 * hash21(id + 2.0)) + hash21(id + 7.0));
            float size = (0.12 + 0.17 * hash21(id + 9.0)) * smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.85, 1.0, life));
            vec2 e = f * vec2(1.0, 0.88);
            e += (vec2(vnoise(g * 3.0), vnoise(g * 3.0 + 9.0)) - 0.5) * size * 0.5; // never perfect circles
            float r = length(e) / max(size, 0.001);
            float edge = 1.5 / (size * cells * resolution.y / 1000.0 + 1.0);
            float c = (1.0 - smoothstep(1.0 - edge, 1.0 + edge * 0.5, r)) * (1.0 - track);
            if (c > cover) {
                cover = c;
                lens = -f / cells * 2.6;
                rim = smoothstep(0.35, 1.0, r) * smoothstep(-0.3, 0.8, -e.y / size);
                glint = exp(-dot(e / size - vec2(0.2, 0.42), e / size - vec2(0.2, 0.42)) * 16.0);
            }
        }
        // heads of the running drops and the beads they leave behind
        vec2 e = vec2(x, (p.y - head) * (p.y > head ? 1.15 : 0.7));
        float r = length(e) / 0.0052;
        float c = running * (1.0 - smoothstep(0.8, 1.05, r));
        float bead = fract(p.y * 55.0 + h * 9.0) - 0.5;
        float br = length(vec2(x + (hash11(floor(p.y * 55.0 + h * 9.0) + lane) - 0.5) * 0.004, bead / 55.0)) / 0.0021;
        float cb = running * (1.0 - smoothstep(0.75, 1.1, br)) * step(0.012, behind) * (1.0 - smoothstep(0.1, 0.34, behind))
                   * step(0.45, hash11(floor(p.y * 55.0 + h * 9.0) * 3.1 + lane));
        if (max(c, cb) > cover) {
            cover = max(c, cb);
            vec2 d = c > cb ? e : vec2(x, bead / 55.0);
            float rr = c > cb ? r : br;
            lens = -d * 2.4;
            rim = smoothstep(0.35, 1.0, rr) * smoothstep(-0.3, 0.8, -d.y / 0.004);
            glint = exp(-dot(d - vec2(0.001, 0.0018), d - vec2(0.001, 0.0018)) * 800000.0);
        }
        if (cover > 0.0) {
            vec3 seen = texture(tex0, uv + lens * vec2(0.5625, 1.0), 1.0).rgb * (1.12 - 0.5 * rim)
                        + vec3(0.2, 0.2, 0.18) * glint;
            glass = mix(glass, seen, cover * min(wet * 1.5, 1.0) * 0.92);
        }
        // streaks of rain outside
        vec2 q = vec2((p.x + p.y * 0.14) * 85.0, p.y * 9.0 - time * 9.0);
        q.y += hash11(floor(q.x)) * 17.0;
        float line = (1.0 - smoothstep(0.04, 0.2, abs(fract(q.x) - 0.5))) * step(0.72, hash21(floor(q)))
                     * smoothstep(0.0, 0.5, fract(q.y)) * (1.0 - smoothstep(0.6, 0.9, fract(q.y)));
        glass += vec3(0.4, 0.46, 0.56) * line * 0.07 * wet;
        // far lightning
        float slot = floor(time / 13.0), age = fract(time / 13.0) * 13.0;
        if (hash11(slot + 2.0) > 0.55)
            glass *= 1.0 + (exp(-wSq((age - 0.45) * 5.0)) + 0.6 * exp(-wSq((age - 1.1) * 4.0))) * 0.45;
        col = mix(col, glass, window_);
    }
    // the lamp breathes a little; its light follows the pointer over the desk
    float flick = vnoise(vec2(time * 6.0, 1.0)) - 0.5;
    float lamp = exp(-dot((p - vec2(0.54, 0.64)) * vec2(0.8, 1.3), (p - vec2(0.54, 0.64)) * vec2(0.8, 1.3)) * 4.0);
    col *= 1.0 + lamp * flick * 0.05 * (1.0 - window_);
    col += col * vec3(1.0, 0.72, 0.42) * close * (1.0 - window_) * 1.2;
    col = mix(col, vec3(0.75, 0.68, 0.6), steam(p, vec2(1.1436, 0.69), 0.3, 3.0) * 0.38 * param2);
    col += vec3(1.0, 0.75, 0.48) * (motes(p, 1.0, vec2(0.12, -0.05)) + motes(p * 1.4, 9.0, vec2(-0.09, -0.07)))
           * (lamp * 0.5 + close) * param3 * 0.6;
    fragColor = vec4(col, 1.0);
}
