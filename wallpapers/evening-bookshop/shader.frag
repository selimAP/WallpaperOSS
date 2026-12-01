// A bookshop on a winter evening (tools/scenes/bookshop.py): swinging pendulum, candle, snow at the window.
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

    // the pendulum takes two seconds from one side and back
    col = swing(col, uv, vec2(0.4817, 0.3288), vec2(0.03, 0.17), sin(time * 3.14159) * 0.085);
    if (glass > 0.0) { // snow falls in the lane outside
        for (int i = 0; i < 4; ++i) {
            float fi = float(i);
            float cells = 62.0 - fi * 13.0;
            vec2 g = p * cells;
            g.y -= time * (0.4 + fi * 0.14);
            g.x += sin(g.y * 0.6 + time * 0.45 + fi * 2.0) * 0.35 + fi * 7.3;
            vec2 id = floor(g), f = fract(g) - 0.25 - 0.5 * hash22(id + fi * 31.0);
            if (hash21(id + fi * 11.0) > 0.38 * param1)
                continue;
            float size = (0.05 + 0.07 * fi / 3.0) * (0.7 + 0.6 * hash21(id + 3.0));
            float flake = 1.0 - smoothstep(size * 0.4, size * 1.2, length(f));
            col = mix(col, vec3(0.42, 0.5, 0.68) + texture(tex0, uv, 4.5).rgb * 0.8, flake * glass * (0.55 + 0.1 * fi));
        }
        // frost gathers in the corners of the panes
        float frost = smoothstep(0.55, 0.85, fbm(p * 38.0)) * smoothstep(0.52, 0.62, uv.y) * 0.18;
        col = mix(col, vec3(0.35, 0.42, 0.55), frost * glass);
    }
    col = candle(col, p, vec2(0.4002 * 1.7778, 0.662), 0.0042);
    col = mix(col, vec3(0.78, 0.72, 0.62), steam(p, vec2(0.8547 * 1.7778, 0.622), 0.15, 5.0) * 0.3 * param2);
    // dust turning in the lamp light
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        vec2 g = p * (24.0 + fi * 17.0) + vec2(time * (0.09 - 0.15 * fi), -time * 0.05);
        g.x += sin(g.y * 0.7 + time * 0.25 + fi) * 0.35;
        vec2 f = fract(g) - 0.2 - 0.6 * hash22(floor(g) + fi * 19.0);
        col += vec3(1.0, 0.72, 0.4) * exp(-dot(f, f) * 380.0) * step(0.8, hash21(floor(g) + 3.0)) * near_.g * 0.9 * (1.0 - glass) * param3;
    }
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
