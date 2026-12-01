// A glasshouse in the rain (tools/scenes/rainy-greenhouse.py): water running down the panes,
// baskets swaying in the draught, drips, damp air and lamp light.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps, b: glass
layout(binding = 3) uniform sampler2D tex2; // the hanging baskets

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

// drops running down the glass, creeping, stopping and slipping on
vec3 runners(vec3 col, vec2 uv, vec2 p, float amount) {
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        float lanes = 26.0 + fi * 17.0;
        float x0 = p.x + fi * 0.37;
        float lane = floor(x0 * lanes);
        float h = hash11(lane * 1.37 + fi * 9.0);
        if (h > 0.42 * amount)
            continue;
        float run = fract(time * (0.03 + 0.04 * hash11(lane + 8.0 + fi)) + h * 7.0) * 1.7 * 12.0;
        float head_ = (floor(run) + smoothstep(0.4, 1.0, fract(run))) / 12.0 * 0.62 - 0.06;
        float x = x0 - (lane + 0.5) / lanes - (vnoise(vec2(p.y * 24.0, lane)) - 0.5) * 0.4 / lanes;
        float behind = head_ - p.y;
        float track = exp(-x * x * 260000.0) * step(0.0, behind) * (1.0 - smoothstep(0.02, 0.2, behind));
        col = mix(col, texture(tex0, uv + vec2(x * 1.6, -0.01)).rgb * 1.2 + 0.02, track * 0.75);
        vec2 e = vec2(x, (p.y - head_) * (p.y > head_ ? 1.2 : 0.72));
        float r = length(e) / (0.0042 - fi * 0.001);
        float c = 1.0 - smoothstep(0.75, 1.1, r);
        vec3 seen = texture(tex0, uv - e * 3.0, 0.5).rgb * (1.25 - 0.5 * r)
                    + vec3(0.2, 0.23, 0.28) * exp(-dot(e - vec2(0.0008, -0.0016), e - vec2(0.0008, -0.0016)) * 900000.0);
        col = mix(col, seen, c);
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
    if (glass > 0.0) {
        // clouds moving over the roof and rain falling outside
        float sky = smoothstep(0.35, 0.6, dot(col, vec3(0.34, 0.45, 0.21))) * (1.0 - smoothstep(0.3, 0.55, uv.y));
        float cloud = fbm(vec2(p.x * 1.8 - time * 0.02, p.y * 4.0 + time * 0.003));
        col *= 1.0 + (cloud - 0.5) * 0.22 * sky * glass;
        vec3 wet = runners(col, uv, p, param1);
        vec2 q = vec2((p.x + p.y * 0.12) * 90.0, p.y * 9.0 - time * 8.0);
        q.y += hash11(floor(q.x)) * 17.0;
        float streak = (1.0 - smoothstep(0.03, 0.16, abs(fract(q.x) - 0.5))) * step(1.0 - 0.2 * param1, hash21(floor(q)))
                       * smoothstep(0.0, 0.55, fract(q.y)) * (1.0 - smoothstep(0.65, 0.95, fract(q.y)));
        wet += vec3(0.2, 0.25, 0.32) * streak * 0.2;
        col = mix(col, wet, glass);
    }
    // lamps and flames breathe, each in its own time
    float own = vnoise(vec2(time * 5.0, floor(p.x * 13.0) * 7.3 + floor(p.y * 9.0))) - 0.5;
    col *= 1.0 + smoothstep(0.55, 1.0, aux.g) * own * 0.2;
    vec3 near_ = texture(tex1, uv, 5.0).rgb;
    col += col * vec3(1.0, 0.65, 0.3) * near_.g * own * 0.35;


    col = swing(col, uv, vec2(0.1691, -0.2826), vec2(0.085, 0.9), (sin(time * 0.83) * 0.011 + (vnoise(vec2(time * 0.17, 1.0)) - 0.5) * 0.022) * param2);
    col = swing(col, uv, vec2(0.7717, -0.1068), vec2(0.072, 0.69), (sin(time * 0.97 + 2.0) * 0.012 + (vnoise(vec2(time * 0.2, 8.0)) - 0.5) * 0.024) * param2);
    col = swing(col, uv, vec2(0.5823, 0.0425), vec2(0.042, 0.45), (sin(time * 1.13 + 4.0) * 0.013 + (vnoise(vec2(time * 0.23, 15.0)) - 0.5) * 0.026) * param2);

    // water drips from the roof and the baskets into the beds
    for (int i = 0; i < 9; ++i) {
        float fi = float(i);
        float h = hash11(fi * 5.1 + 2.0), h2 = hash11(fi * 2.3 + 7.0);
        float cycle = fract(time * (0.22 + 0.2 * h2) + h);
        float fall = clamp((cycle - 0.6) / 0.28, 0.0, 1.0);
        vec2 top = vec2(0.2 + 1.38 * hash11(fi * 9.7), 0.16 + 0.22 * h);
        float bottom = 0.72 + 0.22 * h2;
        vec2 d = p - vec2(top.x, mix(top.y, bottom, fall * fall));
        float stretch = 1.0 + fall * 5.0;
        float drop = exp(-(d.x * d.x * 900000.0 + d.y * d.y * 150000.0 / (stretch * stretch)));
        col += (vec3(0.45, 0.55, 0.65) + col * 0.5) * drop * smoothstep(0.1, 0.55, cycle) * step(cycle, 0.88) * min(param1, 1.0);
        float after = clamp((cycle - 0.88) / 0.12, 0.0, 1.0);
        vec2 s = (p - vec2(top.x, bottom)) * vec2(1.0, 2.8);
        col += vec3(0.4, 0.5, 0.6) * exp(-wSq((length(s) - after * 0.016) * 650.0)) * step(0.001, after) * (1.0 - after) * 0.22 * min(param1, 1.0);
    }
    // warm damp air drifting between the benches, and motes in the lamp light
    float mist = fbm(vec2(p.x * 2.6 - time * 0.022, p.y * 4.2 + time * 0.008));
    col = mix(col, vec3(0.5, 0.58, 0.62), smoothstep(0.45, 0.85, mist) * exp(-wSq((uv.y - 0.6) * 4.5)) * (1.0 - smoothstep(0.35, 0.75, nearness)) * 0.2 * param3);
    vec2 g = p * 34.0 + vec2(time * 0.09, -time * 0.05);
    g.x += sin(g.y * 0.7 + time * 0.2) * 0.35;
    vec2 e = fract(g) - 0.2 - 0.6 * hash22(floor(g));
    col += vec3(1.0, 0.85, 0.6) * exp(-dot(e, e) * 420.0) * step(0.88, hash21(floor(g) + 3.0)) * (0.05 + near_.g * 0.5) * (1.0 - glass) * param3;
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
