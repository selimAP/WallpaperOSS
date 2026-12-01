// Moon Bridge: scene rendered by tools/scenes/moon-bridge.py with live effects.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: sky, b: moving surface
layout(binding = 3) uniform sampler2D tex2; // paper lanterns rendered by tools/scenes/props.py

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

float wake(vec2 p, vec2 m) {
    float d = length((p - m) * vec2(1.0, 2.4));
    return sin(d * 90.0 - time * 7.5) * exp(-d * 9.0) * smoothstep(0.0, 0.03, d);
}

vec4 sprite(sampler2D sheet, vec2 q, float column, float row, float columns, float rows) {
    vec2 inside = step(vec2(0.0), q) * step(q, vec2(1.0));
    vec2 at = (vec2(column, row) + clamp(q, 0.004, 0.996)) / vec2(columns, rows);
    return texture(sheet, at, -0.4) * inside.x * inside.y;
}

float nearPointer(vec2 p, vec2 m, float size) {
    return exp(-dot(p - m, p - m) / (size * size));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.008, 0.005) * param4 * (nearness - 0.4);
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    // the pointer in picture coordinates
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    { // water
        float k = param1;
        float below = max(uv.y - 0.5600, 0.004);
        vec2 w = vec2((uv.x - 0.5) / below * 1.4, 0.8 / below);
        float a = vnoise(w * vec2(1.0, 1.7) + vec2(time * 0.32, -time * 0.8) * 0.4500);
        float b = vnoise(w * vec2(2.9, 4.3) - vec2(time * 0.5, time * 1.3) * 0.4500);
        vec2 bend = vec2((b - 0.5) * 0.0045, (a + b - 1.0) * 0.0055) * min(below * 7.0, 1.0) * 0.5500;
        bend.y += wake(p, m) * 0.007 * touch;
        vec2 moved = uv + bend * k;
        if (texture(tex1, moved).b > 0.5 && aux.b > 0.5)
            uv = moved;
    }
    vec3 col = texture(tex0, uv).rgb;
    { // fireflies: a few real insects, tiny, wandering by the banks and glowing now and then
        for (int i = 0; i < 26; ++i) {
            float fi = float(i);
            if (hash11(fi * 3.9 + 0.4) > 0.65 * param2)
                continue;
            float h = hash11(fi + 1.0), h2 = hash11(fi * 7.1 + 3.0), h3 = hash11(fi * 2.7 + 9.0);
            // most stay near the plants at the left and right, a few venture over the water
            vec2 home = mod(fi, 3.0) < 0.5 ? vec2(0.04 + 0.4 * h, 0.55 + 0.4 * h2)
                      : mod(fi, 3.0) < 1.5 ? vec2(1.33 + 0.42 * h, 0.55 + 0.4 * h2)
                                           : vec2(0.35 + 1.05 * h, 0.78 + 0.2 * h2);
            float t = time * (0.55 + 0.4 * h3);
            vec2 at = home + vec2(sin(t * 0.31 + h * 30.0) * 0.055 + sin(t * 0.83 + h2 * 50.0) * 0.02 + sin(t * 2.1 + fi) * 0.004,
                                  sin(t * 0.43 + h2 * 40.0) * 0.028 + sin(t * 1.17 + h3 * 20.0) * 0.011 + sin(t * 2.6 + fi * 2.0) * 0.003);
            vec2 d = p - at;
            float r2 = dot(d, d);
            if (r2 > 0.0022)
                continue;
            // one glow swells and fades, then the insect stays dark for a while
            float cycle = fract(time / (3.5 + 4.0 * h2) + h3);
            float glow = smoothstep(0.0, 0.09, cycle) * (1.0 - smoothstep(0.18, 0.42, cycle));
            float near_ = 0.55 + 0.65 * smoothstep(0.55, 0.95, home.y);
            float size = 0.0014 * near_;
            float core = exp(-r2 / (size * size));
            vec3 tint = vec3(0.78, 1.0, 0.36);
            col += (mix(tint, vec3(1.0, 1.0, 0.8), 0.35) * core * 0.95 + tint * exp(-r2 / (size * size * 26.0)) * 0.16) * glow;
            // the plants around catch a little of it
            col += col * tint * exp(-r2 * 2600.0) * glow * 0.5;
        }
    }
    { // lanterns
        float k = param3;
        for (int i = 0; i < 17; ++i) { // far ones first
            float fi = float(i);
            float depth = clamp((fi + hash11(fi * 3.7 + 1.0)) / 16.0, 0.0, 1.0);
            float t = fract(time * (0.0035 + 0.0035 * depth) + hash11(fi * 1.7 + 9.0));
            float y = 0.6600 + 0.022 + 0.45 * depth * depth;
            float h = 0.008 + 0.105 * depth * depth;
            vec2 at = vec2((t * 1.3 - 0.15) * 1.7778, y);
            float shown = step(0.5, hash11(fi + 2.0) + depth * 0.5);
            if (i == 16) { // one lantern is guided by the pointer
                at = vec2(m.x, clamp(m.y, 0.6600 + 0.04, 0.93));
                h = 0.01 + 0.2 * max(at.y - 0.6600, 0.0);
                shown = touch;
            }
            // lanterns near the pointer are pushed gently aside
            vec2 away = at - m;
            at.x += away.x / (abs(away.x) + 0.05) * nearPointer(at, m, 0.16) * 0.06 * touch * step(fi, 15.5);
            at.y += sin(time * 0.9 + fi * 2.0) * h * 0.035;
            vec2 q = (p - at) / vec2(h * 0.8, h);
            float cell = mod(fi, 4.0);
            float flick = 0.9 + 0.2 * vnoise(vec2(time * 3.5, fi));
            float amount = shown * clamp(k, 0.0, 1.0);
            // reflection in the water below, broken up by the waves
            vec2 r = vec2(q.x + (vnoise(vec2(p.y * 190.0 - time * 2.2, fi)) - 0.5) * 0.55 * clamp(q.y - 0.3, 0.0, 1.5),
                          0.86 - (q.y * 0.62 - 0.27));
            vec4 mirror = sprite(tex2, r + vec2(0.5, 0.0), cell, 0.0, 4.0, 1.0);
            float below = smoothstep(0.38, 0.5, q.y) * exp(-max(q.y - 0.45, 0.0) * 0.9);
            col += mirror.rgb * below * aux.b * 0.55 * flick * amount;
            vec4 s = sprite(tex2, q + vec2(0.5, 0.5), cell, 0.0, 4.0, 1.0);
            col = col * (1.0 - s.a * amount) + s.rgb * flick * amount * mix(0.85, 1.08, depth);
            vec2 g = (p - at) / h;
            col += vec3(1.0, 0.46, 0.12) * (exp(-dot(g, g) * 1.4) * 0.16 + exp(-dot(g, g) * 0.12) * 0.035) * flick * amount;
        }
    }
    { // mist
        float k = 1.0;
        float band = exp(-wSq((uv.y - 0.5800) / 0.0700));
        float haze = fbm(vec2(p.x * 2.1 - time * 0.035, p.y * 5.5 + time * 0.006));
        float n = fbm(vec2(p.x * 4.7 + time * 0.022, p.y * 9.0 + 3.0));
        float open_ = 1.0 - 0.92 * nearPointer(p, m, 0.17) * touch;
        col = mix(col, vec3(0.280, 0.380, 0.550), clamp((haze * 0.9 + n * 0.5 - 0.42) * band * 0.8000 * k * open_, 0.0, 0.75));
    }
    { // stars
        float k = 1.0;
        // only points that stand out from their surroundings are stars
        float point = smoothstep(0.07, 0.3, dot(texture(tex0, uv).rgb - texture(tex0, uv, 4.0).rgb, vec3(0.333)));
        float flicker = vnoise(uv * 110.0 + vec2(time * 1.5, -time * 1.1)) * 2.0 - 1.0;
        col *= 1.0 + aux.g * point * flicker * 0.45 * k;
        vec2 g = p * 90.0;
        vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id);
        float tw = 0.55 + 0.45 * sin(time * (1.0 + 2.0 * hash21(id + 1.0)) + hash21(id + 2.0) * 40.0);
        col += vec3(0.8, 0.86, 1.0) * exp(-dot(f, f) * 130.0) * step(0.965, hash21(id + 8.0)) * tw * aux.g * 0.5 * k;
    }
    { // lamps
        float k = 1.0;
        float warm = smoothstep(0.45, 0.92, dot(col, vec3(0.45, 0.42, 0.13))) * (1.0 - aux.g);
        float flick = vnoise(vec2(floor(uv.x * 18.0) * 3.1 + time * 5.0, floor(uv.y * 11.0))) - 0.5
                    + 0.6 * (vnoise(vec2(time * 11.0, floor(uv.x * 18.0))) - 0.5);
        col *= 1.0 + warm * flick * 0.22 * k;
    }
    { // now and then a shooting star
        float slot = floor(time / 41.0), age = fract(time / 41.0) * 41.0;
        vec2 from = vec2(0.25 + 1.2 * hash11(slot), 0.04 + 0.2 * hash11(slot + 31.0));
        vec2 dir = normalize(vec2(hash11(slot + 7.0) > 0.5 ? 1.0 : -1.0, 0.42));
        vec2 rel = p - from;
        float along = dot(rel, dir), across = abs(dot(rel, vec2(-dir.y, dir.x)));
        float head = age * 0.55;
        float trail = smoothstep(head - 0.2, head, along) * (1.0 - smoothstep(head, head + 0.006, along));
        col += vec3(0.85, 0.9, 1.0) * trail * exp(-across * 900.0) * (1.0 - smoothstep(0.4, 0.8, age)) * aux.g * 0.8;
    }
    fragColor = vec4(col, 1.0);
}
