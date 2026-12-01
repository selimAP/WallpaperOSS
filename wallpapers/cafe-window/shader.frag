// A seat by a cafe window (tools/scenes/cafe-window.py): rain on the pane, candle, steaming coffee.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps and flames, b: wet ground or glass

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// steam curling up from something hot
float steam(vec2 p, vec2 from, float tall, float seed) {
    vec2 d = p - from;
    float h = -d.y / tall;
    if (h < 0.0 || h > 1.0 || abs(d.x) > tall * 0.55)
        return 0.0;
    float sway = (fbm(vec2(h * 2.6 - time * 0.3, seed)) - 0.47) * h * tall * 0.8;
    float x = (d.x - sway) / (tall * (0.05 + h * 0.2));
    float wisp = fbm(vec2(x * 1.3 + seed, h * 5.0 - time * 0.55));
    return exp(-x * x * 1.7) * smoothstep(0.34, 0.72, wisp) * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.45, 1.0, h));
}

// a small living flame
vec3 candle(vec3 col, vec2 p, vec2 at, float size) {
    vec2 d = (p - at) / size;
    if (dot(d, d) > 90.0)
        return col;
    float lean = (vnoise(vec2(time * 3.1, at.x * 40.0)) - 0.5) * 0.7;
    float tall = 1.0 + 0.35 * (vnoise(vec2(time * 7.0, at.x * 17.0)) - 0.5);
    float up = clamp(-d.y / (2.4 * tall) + 0.35, 0.0, 1.0);
    vec2 q = vec2(d.x - lean * up * up * 1.6, d.y + 0.6);
    float body = 1.0 - smoothstep(0.65, 1.0, length(q * vec2(1.7 + up * 1.4, q.y < 0.0 ? 0.62 / tall : 1.25)));
    col = mix(col, mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.93, 0.7), smoothstep(0.9, -0.3, -q.y)), body);
    return col + vec3(1.0, 0.55, 0.2) * exp(-dot(d, d) * 0.09) * 0.13 * tall;
}

// rain in three depths; each layer only falls in front of what is farther away than itself
vec3 rain(vec3 col, vec2 p, float nearness, vec3 around, float amount) {
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float depth = 0.95 - fi * 0.3;
        if (nearness > depth)
            continue;
        vec2 q = vec2((p.x + p.y * 0.07) * (55.0 + fi * 55.0), p.y * (5.5 + fi * 4.0) - time * (8.5 - fi * 1.3));
        q.y += hash11(floor(q.x) + fi * 37.0) * 19.0;
        float across = abs(fract(q.x) - 0.5 - (hash21(floor(q) + 3.0) - 0.5) * 0.5);
        float streak = (1.0 - smoothstep(0.02, 0.11, across)) * step(1.0 - 0.22 * amount, hash21(floor(q) + fi))
                       * smoothstep(0.0, 0.55, fract(q.y)) * (1.0 - smoothstep(0.68, 0.98, fract(q.y)));
        col += (vec3(0.1, 0.13, 0.2) + around * 0.85) * streak * (0.5 - fi * 0.11);
    }
    return col;
}

// drops resting and creeping on the pane
vec3 pane(vec3 col, vec2 uv, vec2 p, float amount) {
    // a few drops run down, stopping and slipping on
    float lane = floor(p.x * 17.0);
    float h = hash11(lane * 1.37 + 3.0);
    if (h < 0.4 * amount) {
        float run = fract(time * (0.025 + 0.03 * hash11(lane + 8.0)) + h * 7.0) * 1.6 * 13.0;
        float head_ = (floor(run) + smoothstep(0.45, 1.0, fract(run))) / 13.0 * 0.75 - 0.08;
        float x = p.x - (lane + 0.5) / 17.0 - (vnoise(vec2(p.y * 26.0, lane)) - 0.5) * 0.012;
        float behind = head_ - p.y;
        float track = exp(-x * x * 130000.0) * step(0.0, behind) * (1.0 - smoothstep(0.03, 0.26, behind));
        col = mix(col, texture(tex0, uv + vec2(x * 1.4, -0.012)).rgb * 1.15, track * 0.7);
        vec2 e = vec2(x, (p.y - head_) * (p.y > head_ ? 1.15 : 0.7));
        float r = length(e) / 0.0055;
        float c = 1.0 - smoothstep(0.8, 1.1, r);
        col = mix(col, texture(tex0, uv - e * 2.2, 0.5).rgb * (1.2 - 0.45 * r) + vec3(0.12) * exp(-dot(e - vec2(0.001, -0.002), e - vec2(0.001, -0.002)) * 700000.0), c);
    }
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float glass = smoothstep(0.5, 1.0, aux.b);
    vec3 col = texture(tex0, uv).rgb;

    // lamps and flames breathe, each in its own time
    float own = vnoise(vec2(time * 5.0, floor(p.x * 13.0) * 7.3 + floor(p.y * 9.0))) - 0.5;
    col *= 1.0 + smoothstep(0.55, 1.0, aux.g) * own * 0.2;
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * vec3(1.0, 0.65, 0.3) * near_.g * own * 0.35;

    if (glass > 0.0) {
        vec3 around = texture(tex0, uv, 5.0).rgb;
        // the wet street trembles, rain falls, and drops sit on the pane in front of it all
        vec2 shake = (vec2(vnoise(vec2(uv.x * 45.0, uv.y * 130.0 - time * 1.1)), vnoise(vec2(uv.x * 30.0 + 5.0, uv.y * 80.0 + time * 0.8))) - 0.5)
                     * 0.0035 * smoothstep(0.38, 0.45, uv.y) * (1.0 - smoothstep(0.58, 0.62, uv.y));
        vec3 outside = texture(tex0, uv + shake).rgb;
        outside = rain(outside, p, 0.0, around, param1 * 1.2);
        col = mix(col, pane(outside, uv, p, param1), glass);
    }
    col = candle(col, p, vec2(0.484 * 1.7778, 0.6276), 0.0058);
    // candle and oil lamp throw their moving light over the table and the cushions
    float flick = vnoise(vec2(time * 4.0, 1.0)) - 0.5;
    col += col * vec3(1.0, 0.6, 0.25) * exp(-dot(p - vec2(0.86, 0.74), p - vec2(0.86, 0.74)) * 10.0) * flick * 0.26 * (1.0 - glass);
    float other = vnoise(vec2(time * 3.1, 7.0)) - 0.5;
    col += col * vec3(1.0, 0.65, 0.3) * exp(-dot(p - vec2(1.2874, 0.57), p - vec2(1.2874, 0.57)) * 30.0) * other * 0.3;
    col = mix(col, vec3(0.8, 0.74, 0.68), steam(p, vec2(0.5971 * 1.7778, 0.772), 0.2, 3.0) * 0.34 * param2);
    // dust drifting where the lamp light falls
    vec2 g = p * 30.0 + vec2(time * 0.08, -time * 0.04);
    g.x += sin(g.y * 0.7 + time * 0.2) * 0.35;
    vec2 e = fract(g) - 0.2 - 0.6 * hash22(floor(g));
    col += vec3(1.0, 0.72, 0.42) * exp(-dot(e, e) * 420.0) * step(0.84, hash21(floor(g) + 3.0))
           * exp(-dot(p - vec2(0.9, 0.7), p - vec2(0.9, 0.7)) * 6.0) * (1.0 - glass) * param3 * 0.3;
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
