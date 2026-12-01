// A side street after midnight (tools/scenes/tokyo-midnight.py): rain, wet asphalt, living signs, steam.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps and windows, b: ground or glass
layout(binding = 3) uniform sampler2D tex2; // the things which swing, rendered on their own
vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// puts one hanging thing back into the picture, turned about the point it hangs from
vec3 swing(vec3 col, vec2 uv, vec2 pivot, vec2 reach, float angle) {
    vec2 q = (uv - pivot) * vec2(1.7778, 1.0);
    if (abs(q.x) > reach.x * 2.6 || q.y < -0.03 || q.y > reach.y * 1.25)
        return col;
    vec2 from = wRot(-angle) * q;
    if (abs(from.x) > reach.x * 1.7778 * 1.15 || from.y < -0.008 || from.y > reach.y * 1.08)
        return col;
    vec4 s = texture(tex2, pivot + from / vec2(1.7778, 1.0), -0.4);
    return col * (1.0 - s.a) + s.rgb;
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

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float ground = smoothstep(0.5, 1.0, aux.b) * smoothstep(0.55, 0.66, uv.y);
    // drops strike the puddles
    vec2 wobble = vec2(0.0);
    float rings = 0.0;
    if (ground > 0.0) {
        float below = max(uv.y - 0.55, 0.03);
        vec2 w = vec2((uv.x - 0.5) / below * 2.0, 1.2 / below);
        for (int i = 0; i < 3; ++i) {
            vec2 g = w * (3.6 + float(i) * 1.6) + float(i) * 13.7;
            vec2 id = floor(g);
            float rate = 0.9 + 0.5 * hash21(id);
            float age = fract(time * rate + hash21(id + 5.0));
            vec2 e = fract(g) - 0.5 - (hash22(id + floor(time * rate + hash21(id + 5.0))) - 0.5) * 0.45;
            float r = length(e) - age * 0.42;
            float ring = exp(-r * r * 800.0) * wSq(1.0 - age) * step(1.0 - 0.42 * param1, hash21(id + 9.0));
            rings += ring;
            wobble += normalize(e + 0.0001) * ring * 0.0055;
        }
        wobble += (vec2(vnoise(w * 2.1 + time * 0.7), vnoise(w * 2.9 - time * 0.8)) - 0.5) * 0.0016;
    }
    vec3 col = texture(tex0, uv + wobble * ground).rgb;
    col += (texture(tex0, uv, 4.0).rgb + 0.1) * rings * ground * 0.18;

    // two old signs stutter now and then; the others hum very quietly
    float sign_ = smoothstep(0.55, 1.0, aux.g);
    col *= 1.0 + sign_ * 0.025 * sin(time * 7.0 + uv.x * 9.0) * param3;
    for (int i = 0; i < 2; ++i) {
        vec4 box_ = i == 0 ? vec4(0.186, 0.125, 0.268, 0.275) : vec4(0.362, 0.028, 0.397, 0.368);
        if (uv.x < box_.x || uv.y < box_.y || uv.x > box_.z || uv.y > box_.w)
            continue;
        float fi = float(i);
        float slot = floor(time * 0.31 + fi * 0.5);
        float bad = step(0.7, hash11(slot * 3.7 + fi * 11.0)) * step(0.55, vnoise(vec2(time * 19.0, fi * 7.0)));
        col *= 1.0 - bad * smoothstep(0.28, 0.65, max(col.r, max(col.g, col.b))) * 0.6 * min(param3, 1.5);
    }
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * near_.g * (vnoise(vec2(time * 4.0, uv.x * 5.0)) - 0.5) * 0.12 * param3;
    col = swing(col, uv, vec2(0.1574, 0.2744), vec2(0.032, 0.18),
                (sin(time * 1.50 + 0.0) * 0.03 + (vnoise(vec2(time * 0.21, 2.0)) - 0.5) * 0.08) * param2);
    col = swing(col, uv, vec2(0.2185, 0.3241), vec2(0.027, 0.15),
                (sin(time * 1.63 + 2.4) * 0.03 + (vnoise(vec2(time * 0.21, 7.0)) - 0.5) * 0.08) * param2);
    col = swing(col, uv, vec2(0.6852, 0.3838), vec2(0.022, 0.115),
                (sin(time * 1.76 + 4.8) * 0.03 + (vnoise(vec2(time * 0.21, 12.0)) - 0.5) * 0.08) * param2);

    // steam from the kitchen drifts out of the noodle shop
    vec2 from = vec2(0.2 * 1.7778, 0.66);
    vec2 s = p - from;
    float rise = clamp(-s.y / 0.34, 0.0, 1.0);
    float across = (s.x - rise * 0.09 - (fbm(vec2(rise * 3.0 - time * 0.2, 2.0)) - 0.5) * 0.1) / (0.025 + rise * 0.09);
    float puff = fbm(vec2(across * 1.6, rise * 6.0 - time * 0.55));
    col = mix(col, vec3(0.42, 0.34, 0.36), exp(-across * across) * smoothstep(0.4, 0.75, puff) * rise * (1.0 - rise) * step(s.y, 0.0) * 0.8);

    // rain, coloured by the light it falls through
    vec3 around = texture(tex0, uv, 4.5).rgb;
    col = rain(col, p, nearness, around * 1.1, param1);
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
