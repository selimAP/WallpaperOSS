// A living web of light in three depths: sharp in front, soft far away, signals running along the threads.
vec2 node(vec2 id, float seed, float t) {
    vec2 h = hash22(id + seed);
    return id + 0.5 + 0.4 * vec2(sin(t * (0.35 + 0.35 * h.x) + h.y * 40.0), cos(t * (0.3 + 0.35 * h.y) + h.x * 40.0));
}

vec3 web(vec2 uv, vec2 cursor, float scale, float seed, float focus, float strength, float t) {
    vec2 p = uv * scale + seed * 7.3;
    vec2 cur = cursor * scale + seed * 7.3;
    vec2 base = floor(p);
    float soft = 1.0 - focus;
    float line = scale / resolution.y * (1.0 + soft * 9.0);
    float reach = 1.55 * param2;
    vec2 n[9];
    for (int i = 0; i < 9; ++i)
        n[i] = node(base + vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0), seed, t);
    // the far layer is only soft points, the middle one has no signals
    int threads = focus < 0.4 ? 0 : 12;
    vec3 col = vec3(0.0);
    // threads from the middle point to its neighbours and between the direct neighbours
    for (int i = 0; i < 12; ++i) {
        if (i >= threads)
            break;
        vec2 a, b;
        if (i < 8) {
            int k = i < 4 ? i : i + 1;
            a = n[4];
            b = n[k];
        } else if (i == 8) {
            a = n[1]; b = n[3];
        } else if (i == 9) {
            a = n[1]; b = n[5];
        } else if (i == 10) {
            a = n[7]; b = n[3];
        } else {
            a = n[7]; b = n[5];
        }
        float len = length(a - b);
        float link = smoothstep(reach, reach * 0.4, len);
        if (link <= 0.0)
            continue;
        vec2 pa = p - a, ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        float d = length(pa - ba * h);
        if (d > 0.45)
            continue;
        float near_ = exp(-dot(mix(a, b, h) - cur, mix(a, b, h) - cur) * 0.9);
        vec3 tint = mix(color1.rgb, color2.rgb, near_);
        col += tint * (exp(-wSq(d / line) * 1.5) * 0.5 + exp(-d * (13.0 - soft * 8.0)) * 0.07) * link * (1.0 + near_ * 1.6);
        // a signal travelling along the thread
        if (focus > 0.8 && d < 0.2) {
            float key = hash21(floor(a + b) + seed);
            float run = fract(t * (0.25 + key * 0.3) + key * 7.0);
            float signal = exp(-wSq((h - run) * len * 7.0)) * step(0.6, fract(key * 13.0));
            col += mix(tint, vec3(1.0), 0.6) * signal * exp(-d * 30.0) * link * 0.9;
        }
    }
    for (int i = 0; i < 9; ++i) {
        vec2 id = base + vec2(mod(float(i), 3.0) - 1.0, floor(float(i) / 3.0) - 1.0);
        float d = length(p - n[i]);
        if (d > 0.5 && i != 4)
            continue;
        float h = hash21(id + seed * 3.0);
        float near_ = exp(-dot(n[i] - cur, n[i] - cur) * 0.9);
        float tw = 0.75 + 0.25 * sin(time * 2.0 + h * 30.0);
        vec3 tint = mix(color1.rgb, color2.rgb, near_);
        float radius = 0.025 + 0.04 * h * h + soft * 0.09;
        // out of focus points turn into soft discs
        float disc = smoothstep(radius, radius * (0.55 - soft * 0.35), d) * (1.0 - soft * 0.55);
        col += (mix(tint, vec3(1.0), 0.55 * focus) * disc + tint * exp(-d * (11.0 - soft * 6.0)) * 0.34) * tw * (1.0 + near_);
        // a thin ring around the larger ones
        col += tint * exp(-wSq((d - 0.14 - 0.03 * sin(time + h * 20.0)) * 90.0)) * step(0.82, h) * focus * 0.5;
        float d2 = length(p - cur), ld = wSeg(p, cur, n[i]);
        float pull = smoothstep(2.6 * param2, 0.3, length(n[i] - cur));
        col += color2.rgb * exp(-wSq(ld / line) * 1.5) * pull * 0.32 * focus * step(0.004, length(cursor)) * step(abs(float(i) - 4.0), 0.5);
    }
    return col * strength;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 auto_ = vec2(0.36 * sin(time * 0.17), 0.2 * sin(time * 0.23));
    vec2 cursor = mix(auto_, wUv(mouse * resolution), touch);
    vec2 look = (mouse - 0.5) * touch;
    float t = time * param1;
    float cloud = fbm(uv * 1.7 + vec2(t * 0.012, 0.0));
    vec3 col = color3.rgb * (1.4 - 0.8 * length(uv));
    col += color1.rgb * smoothstep(0.35, 0.85, cloud) * 0.075 + color2.rgb * smoothstep(0.45, 0.9, fbm(uv * 2.3 - 4.0)) * 0.045;
    col += color2.rgb * exp(-dot(uv - cursor, uv - cursor) * 14.0) * 0.1;
    col += web(uv + look * 0.012 + vec2(t * 0.004, 0.0), cursor + look * 0.012 + vec2(t * 0.004, 0.0), 12.0, 3.0, 0.15, 0.2, t * 0.6);
    col += web(uv + look * 0.035 - vec2(t * 0.003, 0.0), cursor + look * 0.035 - vec2(t * 0.003, 0.0), 7.5, 11.0, 0.62, 0.38, t * 0.8);
    col += web(uv + look * 0.07, cursor + look * 0.07, 4.2, 0.0, 1.0, 0.92, t);
    // dust
    vec2 g = (uv + look * 0.05) * 34.0 + vec2(t * 0.15, -t * 0.08);
    vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id);
    col += color1.rgb * exp(-dot(f, f) * 170.0) * step(0.86, hash21(id + 2.0)) * 0.35;
    float d = length(uv - cursor);
    col += mix(color2.rgb, vec3(1.0), 0.5) * (exp(-d * d * 14000.0) + exp(-d * 22.0) * 0.18);
    col = col / (1.0 + col * 0.25) * 1.12;
    color = vec4(col, 1.0);
}
