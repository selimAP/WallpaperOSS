// A cafe on a rainy evening (tools/scenes/rainy-cafe.py): rain, a dripping awning, rings in the
// puddles, steam, candle light and a swinging sign.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps and flames, b: wet ground or glass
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

// height of the awning's front edge and of the pavement below it, across the picture
float edgeAt(float x) { return mix(0.271, 0.374, clamp(x / 0.72, 0.0, 1.0)); }
float floorAt(float x) { return mix(1.115, 0.869, clamp(x / 0.72, 0.0, 1.0)); }

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float ground = smoothstep(0.5, 1.0, aux.b) * smoothstep(0.55, 0.65, uv.y);
    float open_ = max(1.0 - smoothstep(0.7, 0.76, uv.x), 0.0) * smoothstep(floorAt(uv.x) + 0.015, floorAt(uv.x) - 0.015, uv.y);
    float dry = open_ * smoothstep(edgeAt(uv.x) - 0.01, edgeAt(uv.x) + 0.04, uv.y);

    // drops land on the wet stones: rings spread and the reflections tremble
    vec2 wobble = vec2(0.0);
    float rings = 0.0;
    if (ground > 0.0) {
        float below = max(uv.y - 0.48, 0.03);
        vec2 w = vec2((uv.x - 0.5) / below * 2.2, 1.3 / below);
        for (int i = 0; i < 3; ++i) {
            vec2 g = w * (4.0 + float(i) * 1.7) + float(i) * 13.7;
            vec2 id = floor(g);
            float rate = 0.9 + 0.5 * hash21(id);
            float age = fract(time * rate + hash21(id + 5.0));
            vec2 e = fract(g) - 0.5 - (hash22(id + floor(time * rate + hash21(id + 5.0))) - 0.5) * 0.45;
            float r = length(e) - age * 0.42;
            float ring = exp(-r * r * 900.0) * wSq(1.0 - age) * step(1.0 - 0.4 * param1, hash21(id + 9.0)) * (1.0 - dry);
            rings += ring;
            wobble += normalize(e + 0.0001) * ring * 0.0045;
        }
        wobble += (vec2(vnoise(w * 2.3 + time * 0.8), vnoise(w * 3.1 - time * 0.9)) - 0.5) * 0.0013;
    }
    vec3 col = texture(tex0, uv + wobble * ground).rgb;
    col += vec3(0.4, 0.5, 0.7) * rings * ground * 0.09;
    // lamps and flames breathe, each in its own time
    float own = vnoise(vec2(time * 5.0, floor(p.x * 13.0) * 7.3 + floor(p.y * 9.0))) - 0.5;
    col *= 1.0 + smoothstep(0.55, 1.0, aux.g) * own * 0.2;
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * vec3(1.0, 0.65, 0.3) * near_.g * own * 0.35;

    col = swing(col, uv, vec2(0.8406, 0.2596), vec2(0.05, 0.165),
                (sin(time * 1.15) * 0.045 + (vnoise(vec2(time * 0.23, 4.0)) - 0.5) * 0.08) * param2);
    col = candle(col, p, vec2(0.2834 * 1.7778, 0.7229), 0.0032);
    col = mix(col, vec3(0.74, 0.72, 0.7), steam(p, vec2(0.2535 * 1.7778, 0.742), 0.12, 3.0) * 0.26 * param3);

    // water gathers along the edge of the awning and falls
    for (int i = 0; i < 22; ++i) {
        float fi = float(i);
        float h = hash11(fi * 4.7 + 1.0);
        float x = (fi + 0.6 * h) / 22.0 * 0.715;
        float cycle = fract(time * (0.45 + 0.4 * hash11(fi + 7.0)) + h * 9.0);
        float fall = clamp((cycle - 0.55) / 0.3, 0.0, 1.0);
        float top = edgeAt(x) + 0.004, bottom = min(floorAt(x), 0.99);
        vec2 d = p - vec2(x * 1.7778, mix(top, bottom, fall * fall));
        if (abs(d.x) > 0.05)
            continue;
        float stretch = 1.0 + fall * 5.0;
        float drop = exp(-(d.x * d.x * 800000.0 + d.y * d.y * 150000.0 / (stretch * stretch)));
        float swell = smoothstep(0.0, 0.5, cycle) * step(cycle, 0.85) * step(h, 0.4 + 0.5 * param1);
        col += (vec3(0.4, 0.45, 0.55) + col * 0.6) * drop * swell;
        float after = clamp((cycle - 0.85) / 0.15, 0.0, 1.0);
        vec2 sp = (p - vec2(x * 1.7778, bottom)) * vec2(1.0, 3.0);
        col += vec3(0.45, 0.52, 0.66) * exp(-wSq((length(sp) - after * 0.017) * 620.0)) * step(0.001, after) * (1.0 - after) * 0.3;
    }
    // the rain itself; under the awning only the farthest streaks show through the picture
    vec3 around = texture(tex0, uv, 5.5).rgb;
    col = mix(rain(col, p, nearness, around, param1), col, dry * 0.9);
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
