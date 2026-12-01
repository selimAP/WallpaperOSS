// A snowy lane (tools/scenes/snow-street.py): falling snow, twinkling lights, a swinging bakery sign.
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

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    vec3 col = texture(tex0, uv).rgb;

    // lamps and flames breathe, each in its own time
    float own = vnoise(vec2(time * 5.0, floor(p.x * 13.0) * 7.3 + floor(p.y * 9.0))) - 0.5;
    col *= 1.0 + smoothstep(0.55, 1.0, aux.g) * own * 0.2;
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * vec3(1.0, 0.65, 0.3) * near_.g * own * 0.35;

    col = swing(col, uv, vec2(0.2683, 0.3681), vec2(0.04, 0.15),
                (sin(time * 1.05) * 0.045 + (vnoise(vec2(time * 0.2, 9.0)) - 0.5) * 0.07) * param2);
    // the strings of lights sparkle very gently
    float bulb = smoothstep(0.8, 0.98, dot(col, vec3(0.34, 0.45, 0.21))) * smoothstep(0.5, 1.0, aux.g);
    float spark = vnoise(vec2(time * 1.7 + floor(uv.x * 90.0) * 5.1, floor(uv.y * 60.0)));
    col += vec3(1.0, 0.7, 0.35) * near_.g * 0.05 * (0.6 + 0.8 * spark) * param3;
    col *= 1.0 + bulb * (spark - 0.5) * 0.25 * param3;

    // snow in five depths: fine and slow far away, large and soft close by
    float wind = sin(time * 0.07) * 0.5 + (vnoise(vec2(time * 0.11, 2.0)) - 0.5);
    for (int i = 0; i < 5; ++i) {
        float fi = float(i);
        float depth = 0.15 + fi * 0.21; // nearness of this layer
        if (nearness > depth + 0.12)
            continue;
        float cells = 46.0 - fi * 8.6;
        vec2 g = p * cells;
        g.y -= time * (0.45 + fi * 0.13);
        g.x += sin(g.y * 0.55 + time * (0.4 + 0.07 * fi) + fi * 2.0) * 0.35 - wind * time * 0.06 + fi * 7.3;
        vec2 id = floor(g), f = fract(g) - 0.25 - 0.5 * hash22(id + fi * 31.0);
        if (hash21(id + fi * 11.0) > 0.4 * param1)
            continue;
        float size = (0.035 + 0.075 * fi / 4.0) * (0.7 + 0.6 * hash21(id + 3.0));
        float soft = i == 4 ? 0.9 : 0.45;
        float flake = 1.0 - smoothstep(size * (1.0 - soft), size * (1.0 + soft * 0.4), length(f));
        vec3 lit = vec3(0.55, 0.62, 0.78) + texture(tex0, uv, 5.0).rgb * 0.7;
        col = mix(col, lit, flake * (i == 4 ? 0.45 : 0.75));
    }
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
