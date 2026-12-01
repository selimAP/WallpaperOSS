// An alley of paper lanterns (tools/scenes/lantern-alley.py): swinging lanterns, falling leaves, wet cobbles.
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
    float ground = smoothstep(0.5, 1.0, aux.b);
    vec2 wobble = (vec2(vnoise(vec2(uv.x * 55.0, uv.y * 120.0 - time * 0.7)), vnoise(vec2(uv.x * 40.0 + 7.0, uv.y * 90.0 + time * 0.5))) - 0.5)
                  * 0.0022 * ground * smoothstep(0.2, 0.5, texture(tex0, uv, 3.0).r);
    vec3 col = texture(tex0, uv + wobble).rgb;

    // lamps and flames breathe, each in its own time
    float own = vnoise(vec2(time * 5.0, floor(p.x * 13.0) * 7.3 + floor(p.y * 9.0))) - 0.5;
    col *= 1.0 + smoothstep(0.55, 1.0, aux.g) * own * 0.2;
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * vec3(1.0, 0.65, 0.3) * near_.g * own * 0.35;
    col = swing(col, uv, vec2(0.3726, 0.1026), vec2(0.04, 0.2),
                (sin(time * 1.35 + 0.0) * 0.05 + (vnoise(vec2(time * 0.19, 1.0)) - 0.5) * 0.11) * param2);
    col = swing(col, uv, vec2(0.5862, 0.1026), vec2(0.041, 0.2),
                (sin(time * 1.44 + 2.1) * 0.05 + (vnoise(vec2(time * 0.19, 8.0)) - 0.5) * 0.11) * param2);
    col = swing(col, uv, vec2(0.4813, 0.2437), vec2(0.026, 0.127),
                (sin(time * 1.53 + 4.2) * 0.05 + (vnoise(vec2(time * 0.19, 15.0)) - 0.5) * 0.11) * param2);
    col = swing(col, uv, vec2(0.4499, 0.3471), vec2(0.02, 0.1),
                (sin(time * 1.62 + 6.3) * 0.05 + (vnoise(vec2(time * 0.19, 22.0)) - 0.5) * 0.11) * param2);
    col = swing(col, uv, vec2(0.5491, 0.3477), vec2(0.02, 0.1),
                (sin(time * 1.71 + 8.4) * 0.05 + (vnoise(vec2(time * 0.19, 29.0)) - 0.5) * 0.11) * param2);
    col = swing(col, uv, vec2(0.5241, 0.39), vec2(0.0145, 0.072),
                (sin(time * 1.80 + 10.5) * 0.05 + (vnoise(vec2(time * 0.19, 36.0)) - 0.5) * 0.11) * param2);
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(0.6624, 0.2266), p - vec2(0.6624, 0.2266)) * 22.5)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 0.0)));
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(1.0421, 0.2266), p - vec2(1.0421, 0.2266)) * 22.5)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 1.0)));
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(0.8557, 0.3224), p - vec2(0.8557, 0.3224)) * 55.8)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 2.0)));
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(0.7998, 0.4091), p - vec2(0.7998, 0.4091)) * 90.0)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 3.0)));
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(0.9762, 0.4097), p - vec2(0.9762, 0.4097)) * 90.0)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 4.0)));
    col += vec3(1.0, 0.42, 0.1) * exp(-dot(p - vec2(0.9317, 0.4346), p - vec2(0.9317, 0.4346)) * 173.6)
           * (0.035 + 0.03 * vnoise(vec2(time * 2.3, 5.0)));

    // evening mist drifting at the far end of the alley
    float mist = fbm(vec2(p.x * 4.0 - time * 0.035, p.y * 7.0 + time * 0.008));
    float where_ = exp(-dot((p - vec2(0.92, 0.55)) * vec2(1.6, 2.6), (p - vec2(0.92, 0.55)) * vec2(1.6, 2.6)));
    col = mix(col, vec3(0.2, 0.13, 0.13), smoothstep(0.4, 0.85, mist) * where_ * (1.0 - smoothstep(0.25, 0.6, nearness)) * 0.45 * param3);

    // leaves drift down, turning over as they fall
    for (int i = 0; i < 26; ++i) {
        float fi = float(i);
        float depth = hash11(fi * 3.3 + 2.0);
        if (hash11(fi * 9.1 + 5.0) > 0.65 * param1)
            continue;
        float z = 0.62 + 0.38 * depth * depth; // nearness
        float life = time * (0.05 + 0.035 * depth) + hash11(fi * 7.0);
        float run = floor(life), t = fract(life);
        float h = hash11(fi + run * 0.37), h2 = hash11(fi * 2.0 + run * 0.91);
        vec2 at = vec2(0.45 + 0.88 * h + sin(t * (9.0 + 5.0 * h2) + fi) * 0.045 * (0.4 + depth) + (t - 0.5) * 0.12, -0.08 + t * 1.16);
        float size = 0.006 + 0.017 * depth * depth;
        vec2 d = p - at;
        if (dot(d, d) > size * size * 2.0)
            continue;
        d = wRot(sin(t * 13.0 + fi) * 1.6 + fi) * d;
        float flat_ = 0.25 + 0.75 * abs(cos(t * (17.0 + 9.0 * h) + fi));
        vec2 e = d / vec2(size, size * 0.62 * flat_);
        float shape = abs(e.y) + e.x * e.x * (e.x > 0.0 ? 1.15 : 0.85);
        float leaf = (1.0 - smoothstep(0.75, 1.0, shape)) * (1.0 - smoothstep(z + 0.1, z + 0.18, nearness));
        vec3 tint = mix(vec3(0.5, 0.16, 0.02), vec3(0.62, 0.36, 0.03), h2) * (0.35 + 0.75 * texture(tex0, uv, 5.0).r + 0.25 * flat_);
        tint *= 1.0 - 0.35 * exp(-wSq(e.y * 9.0));
        col = mix(col, tint, leaf);
    }
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
