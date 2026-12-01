// A small library by the fire (tools/scenes/cozy-library.py): flames, candle light, rain at the window.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps (1) and hearth (0.5), b: window

const vec2 FIRE = vec2(0.3822, 0.737); // foot of the flames in the picture

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// one sheet of flame; q.x is centred, q.y runs from the embers upwards
float flame(vec2 q, float seed) {
    if (q.y < -0.15 || q.y > 1.5 || abs(q.x) > 1.0)
        return 0.0;
    float rise = time * 1.9;
    vec2 warp = vec2(fbm(q * vec2(2.6, 1.7) + vec2(seed, -rise)), fbm(q * 2.3 + vec2(seed + 9.0, -rise * 0.8))) - 0.47;
    vec2 w = q + warp * vec2(0.62, 0.45) * smoothstep(-0.1, 0.5, q.y);
    float width = 0.62 * pow(clamp(1.0 - w.y * 0.82, 0.0, 1.0), 1.25) * smoothstep(-0.18, 0.12, w.y);
    float tongues = fbm(w * vec2(5.5, 2.4) + vec2(seed, -time * 3.1));
    // Above the tip the flame has no width. smoothstep() over an empty range is undefined and
    // gives "inside" on Linux drivers, which painted boxes of flame into the air above the fire.
    if (width < 0.003)
        return 0.0;
    float body = 1.0 - smoothstep(width * 0.15, width, abs(w.x));
    return clamp(body * (0.35 + 1.35 * tongues) - w.y * 0.42, 0.0, 1.0);
}

vec3 fireColor(float heat) {
    vec3 c = mix(vec3(0.0), vec3(0.62, 0.06, 0.0), smoothstep(0.04, 0.3, heat));
    c = mix(c, vec3(1.0, 0.36, 0.02), smoothstep(0.25, 0.55, heat));
    c = mix(c, vec3(1.0, 0.72, 0.22), smoothstep(0.5, 0.82, heat));
    return mix(c, vec3(1.0, 0.95, 0.76), smoothstep(0.8, 1.0, heat));
}

// steam curling upwards from the cup
float steam(vec2 p, vec2 from, float tall) {
    vec2 d = p - from;
    float h = -d.y / tall;
    if (h < 0.0 || h > 1.0 || abs(d.x) > tall * 0.55)
        return 0.0;
    float sway = (fbm(vec2(h * 2.6 - time * 0.3, 3.0)) - 0.47) * h * tall * 0.8;
    float x = (d.x - sway) / (tall * (0.045 + h * 0.2));
    float wisp = fbm(vec2(x * 1.3 + 3.0, h * 5.0 - time * 0.55));
    return exp(-x * x * 1.7) * smoothstep(0.34, 0.72, wisp) * smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.45, 1.0, h));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    vec3 col = texture(tex0, uv).rgb;
    float window_ = smoothstep(0.5, 1.0, aux.b);
    float hearth = 1.0 - smoothstep(0.08, 0.2, abs(aux.g - 0.5));
    float lamps = smoothstep(0.75, 1.0, aux.g);

    // rain: streaks in the dark outside, small drops resting and creeping on the panes
    if (window_ > 0.0) {
        vec2 q = vec2((p.x + p.y * 0.12) * 120.0, p.y * 13.0 - time * 8.0);
        q.y += hash11(floor(q.x)) * 17.0;
        float line_ = (1.0 - smoothstep(0.05, 0.22, abs(fract(q.x) - 0.5))) * step(0.7, hash21(floor(q)))
                      * smoothstep(0.0, 0.5, fract(q.y)) * (1.0 - smoothstep(0.6, 0.9, fract(q.y)));
        col += vec3(0.3, 0.4, 0.6) * line_ * 0.09 * param2 * window_;
        for (int layer = 0; layer < 2; ++layer) {
            float fl = float(layer);
            vec2 g = p * (150.0 - fl * 60.0) + fl * 17.3;
            if (layer == 1)
                g.y -= floor(time * (0.5 + hash11(floor(g.x))) + hash11(floor(g.x) + 2.0) * 9.0) * 0.17;
            vec2 id = floor(g);
            if (hash21(id + 5.0 + fl) > (0.13 - fl * 0.07) * param2)
                continue;
            vec2 f = fract(g) - 0.3 - 0.4 * hash22(id + fl * 31.0);
            float r = length(f * vec2(1.0, 0.85)) / (0.13 + 0.14 * hash21(id + 9.0));
            float drop = (1.0 - smoothstep(0.6, 1.2, r)) * window_;
            vec3 seen = texture(tex0, uv - f * 0.012, 1.0).rgb * (1.15 - 0.4 * r * r)
                        + vec3(0.22, 0.26, 0.34) * exp(-dot(f - vec2(0.03, 0.06), f - vec2(0.03, 0.06)) * 220.0);
            col = mix(col, seen, drop * 0.85);
        }
        float slot = floor(time / 17.0), age = fract(time / 17.0) * 17.0;
        if (hash11(slot + 5.0) > 0.7)
            col += col * window_ * (exp(-wSq((age - 0.2) * 9.0)) + 0.6 * exp(-wSq((age - 0.55) * 8.0))) * 0.9;
    }

    // the whole room breathes with the fire
    float pulse = vnoise(vec2(time * 5.0, 2.0)) * 0.6 + vnoise(vec2(time * 11.0, 8.0)) * 0.4;
    vec2 from = (p - vec2(FIRE.x * 1.7778, 0.68)) * vec2(0.75, 1.1);
    float reach = exp(-length(from) * 2.0);
    float warm = clamp((col.r - col.b) * 3.0, 0.0, 1.0);
    col *= 1.0 + warm * (pulse - 0.5) * (0.015 + 0.2 * reach) * param1;
    col += vec3(1.0, 0.38, 0.07) * reach * reach * 0.045 * pulse * param1 * (1.0 - window_);

    // glowing embers instead of an even light in the grate
    float bright = smoothstep(0.34, 0.66, dot(col, vec3(0.333))) * hearth * smoothstep(0.7, 0.72, uv.y);
    float glow = vnoise(uv * vec2(160.0, 220.0) + vec2(time * 0.7, -time * 0.5));
    col = mix(col, col * vec3(0.95, 0.4, 0.15) * (0.25 + 1.0 * glow), bright);

    // flames between the fire dogs
    vec2 f = vec2((uv.x - FIRE.x) * 1.7778, FIRE.y - uv.y);
    if (hearth > 0.0 && abs(f.x) < 0.14) {
        float size = 0.1 * param1;
        vec2 q = f / max(size, 0.01);
        float heat = flame(q * vec2(1.15, 1.0), 1.0) * 0.85
                   + flame((q - vec2(-0.5, -0.08)) * vec2(1.7, 1.35), 5.0) * 0.65
                   + flame((q - vec2(0.48, -0.06)) * vec2(1.8, 1.5), 11.0) * 0.6
                   + flame((q - vec2(0.12, -0.12)) * vec2(2.4, 2.1), 23.0) * 0.5;
        heat = clamp(heat, 0.0, 1.0) * smoothstep(0.1, 0.5, hearth);
        heat *= 0.75 + 0.45 * vnoise(vec2(q.x * 7.5 + vnoise(q * 3.0 - time) * 2.0, q.y * 3.2 - time * 4.6));
        col = col * (1.0 - smoothstep(0.1, 0.8, heat) * 0.4) + fireColor(heat) * smoothstep(0.0, 0.55, heat) * 0.78;
        // a few sparks go up the chimney
        vec2 g = f * 34.0;
        g.y -= time * 1.7;
        g.x += sin(g.y * 0.7 + time) * 0.6;
        vec2 e = fract(g) - 0.5 - (hash22(floor(g)) - 0.5) * 0.6;
        col += vec3(1.0, 0.55, 0.14) * exp(-dot(e, e * vec2(1.0, 0.45)) * 220.0) * step(0.93, hash21(floor(g) + 7.0))
               * smoothstep(0.03, 0.08, f.y) * (1.0 - smoothstep(0.1, 0.19, f.y)) * hearth * 1.6 * param1;
    }

    // every candle and lamp flickers on its own
    float own = vnoise(vec2(time * 7.0, floor(p.x * 14.0) * 9.0)) - 0.5;
    col *= 1.0 + lamps * own * 0.35;
    col = mix(col, vec3(0.72, 0.66, 0.58), steam(p, vec2(0.881 * 1.7778, 0.672), 0.17) * 0.32 * param3);
    // dust drifting where the light falls
    vec2 g = p * 26.0 + vec2(time * 0.07, -time * 0.035);
    g.x += sin(g.y * 0.7 + time * 0.2) * 0.35;
    vec2 e = fract(g) - 0.2 - 0.6 * hash22(floor(g));
    col += vec3(1.0, 0.72, 0.42) * exp(-dot(e, e) * 420.0) * step(0.8, hash21(floor(g) + 3.0)) * (reach * 0.35) * (1.0 - window_) * param3;
    fragColor = vec4(col, 1.0);
}
