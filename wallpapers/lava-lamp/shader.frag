// A lava lamp as a real object: turned metal, thick glass, glowing liquid and soft, melting wax.
vec3 blobs[9];

// half width of the lamp at height y (y up, lamp from -0.46 to 0.46)
float profile(float y) {
    if (y < -0.46 || y > 0.455)
        return 0.0;
    if (y < -0.425)
        return 0.15;
    if (y < -0.24) { // the waisted foot
        float t = (y + 0.425) / 0.185;
        return mix(0.148, 0.072, smoothstep(0.0, 1.0, t)) + 0.05 * smoothstep(0.55, 1.0, t);
    }
    if (y < 0.31) { // glass bottle
        float t = (y + 0.24) / 0.55;
        return mix(0.122, 0.06, pow(t, 1.35)) + 0.012 * sin(t * 3.14159);
    }
    return mix(0.064, 0.026, (y - 0.31) / 0.145);
}

// outline of the wax as it appears through the glass: drops which melt into each other
float waxField(vec2 p) {
    float d = 10.0;
    for (int i = 0; i < 9; ++i) {
        vec2 q = p - blobs[i].xy;
        q.y *= 0.86;
        float s = length(q) - blobs[i].z;
        float h = clamp(0.5 + 0.5 * (s - d) / 0.052, 0.0, 1.0);
        d = mix(s, d, h) - 0.052 * h * (1.0 - h);
    }
    return d;
}

// a studio around the lamp, seen only as reflections
vec3 room(vec3 r) {
    // the light by the window moves with the pointer
    r.x -= (mouse.x - 0.5) * 0.7;
    vec3 col = vec3(0.014, 0.012, 0.02) + vec3(0.05, 0.035, 0.04) * max(-r.y, 0.0);
    col += vec3(1.0, 0.92, 0.82) * exp(-wSq((r.x + 0.72) * 7.0)) * smoothstep(-0.5, 0.1, r.y) * smoothstep(0.85, 0.35, r.y) * 1.1;
    col += vec3(0.55, 0.68, 1.0) * exp(-wSq((r.x - 0.84) * 11.0)) * smoothstep(-0.3, 0.2, r.y) * 0.6;
    col += color1.rgb * exp(-wSq((r.x - 0.35) * 2.2)) * 0.05;
    return col;
}

vec3 lamp(vec2 p, out float cover) {
    float w = profile(p.y);
    cover = smoothstep(wPx * 1.2, -wPx * 1.2, abs(p.x) - w) * step(0.0001, w);
    if (cover <= 0.0)
        return vec3(0.0);
    float nx = clamp(p.x / w, -0.999, 0.999);
    float slope = (profile(p.y + 0.003) - profile(p.y - 0.003)) / 0.006;
    vec3 n = normalize(vec3(nx, -clamp(slope, -1.5, 1.5) * 0.8, sqrt(1.0 - nx * nx)));
    vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
    float fresnel = 0.04 + 0.96 * pow(1.0 - n.z, 4.0);
    if (p.y < -0.24 || p.y > 0.31) { // polished metal
        vec3 metal = vec3(0.74, 0.72, 0.7);
        float brushed = 0.96 + 0.08 * vnoise(vec2(p.y * 140.0, nx * 2.0));
        vec3 col = room(r) * metal * 1.35 * brushed + metal * (0.012 + 0.05 * max(dot(n, normalize(vec3(-0.6, 0.5, 0.6))), 0.0));
        // light from the bottle falls on the rims
        float near_ = p.y < 0.0 ? exp(-abs(p.y + 0.245) * 28.0) : exp(-abs(p.y - 0.315) * 30.0) * 0.45;
        col += color2.rgb * near_ * (0.35 + 0.4 * n.z);
        col *= 1.0 - 0.6 * exp(-wSq((p.y + 0.425) * 220.0));
        return col;
    }
    // inside the bottle: the liquid is lit from the bulb at the bottom
    float height = (p.y + 0.24) / 0.55;
    float depth = sqrt(1.0 - nx * nx);
    vec3 liquid = color3.rgb * (0.5 + 0.9 * depth);
    liquid += color1.rgb * exp(-height * 3.4) * (0.35 + 0.35 * depth) + color2.rgb * exp(-height * 9.0) * 0.5;
    liquid *= 0.93 + 0.14 * fbm(vec2(p.x * 22.0, p.y * 14.0 - time * 0.12));
    vec3 col = liquid;
    // the round glass magnifies the wax a little
    vec2 bent = vec2(p.x * (0.9 + 0.1 * nx * nx), p.y);
    float d = waxField(bent);
    // wax lights the liquid around it
    col += color1.rgb * exp(-max(d, 0.0) * 48.0) * 0.2;
    float soft = wPx * 1.7;
    float body_ = 1.0 - smoothstep(-soft, soft, d);
    // never let wax stick out of the bottle
    body_ *= smoothstep(0.002, 0.008, w - abs(p.x));
    if (body_ > 0.0) {
        vec2 e = vec2(0.012, 0.0);
        vec2 grad = vec2(waxField(bent + e.xy) - waxField(bent - e.xy), waxField(bent + e.yx) - waxField(bent - e.yx));
        grad /= max(length(grad), 0.00001);
        // round like a drop: steep at the outline, flat towards the middle
        float inward = clamp(-d / 0.036, 0.0, 1.0);
        float bulge = sqrt(1.0 - wSq(1.0 - inward));
        vec3 wn = normalize(vec3(grad * (1.0 - inward), bulge + 0.12));
        float below = clamp(-wn.y * 0.65 + 0.45, 0.0, 1.0); // glows where it faces the bulb
        vec3 wax = mix(color1.rgb * 0.66, color2.rgb * 1.18, below * exp(-height * 1.4));
        wax = mix(wax, color2.rgb * 1.45, exp(-height * 6.0) * 0.7);
        // light shines through the thin rim
        wax += color1.rgb * wSq(1.0 - inward) * 0.3;
        wax *= 0.76 + 0.34 * clamp(dot(wn, normalize(vec3(-0.35, -0.75, 0.55))), 0.0, 1.0);
        wax += vec3(1.0, 0.86, 0.76) * pow(clamp(dot(wn, normalize(vec3(-0.5, 0.45, 0.74))), 0.0, 1.0), 26.0) * 0.2;
        col = mix(col, mix(wax, liquid, 0.1), body_);
    }
    // a few slow bubbles
    for (int i = 0; i < 5; ++i) {
        float fi = float(i);
        float age = fract(time * (0.035 + 0.012 * fi) + hash11(fi * 7.0));
        vec2 at = vec2((hash11(fi + 3.0) - 0.5) * 0.1 + sin(age * 11.0 + fi) * 0.006, -0.22 + age * 0.5);
        float r = 0.0022 + 0.0016 * hash11(fi + 9.0);
        float ring = length(p - at) / r;
        col += vec3(0.5, 0.45, 0.5) * exp(-wSq((ring - 1.0) * 3.5)) * 0.22 * sin(3.14159 * age) * (1.0 - body_);
    }
    col *= 1.0 - 0.45 * pow(abs(nx), 6.0);
    col += room(r) * (fresnel * 0.9 + 0.045);
    col += vec3(1.0, 0.95, 0.9) * exp(-wSq((nx + 0.62) * 17.0)) * 0.22 + vec3(0.7, 0.8, 1.0) * exp(-wSq((nx - 0.8) * 24.0)) * 0.14;
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = wUv(mouse * resolution);
    vec2 p = uv - vec2(0.0, 0.015);
    float t = time * param1;
    // wax warms at the bottom, rises, cools and sinks again
    for (int i = 0; i < 7; ++i) {
        float fi = float(i);
        float cycle = t * (0.028 + 0.017 * hash11(fi + 2.0)) + hash11(fi * 3.7);
        float up = 0.5 - 0.5 * cos(cycle * 6.28318);
        float y = -0.21 + 0.47 * mix(up, abs(fract(cycle) * 2.0 - 1.0), 0.45) + 0.012 * sin(cycle * 19.0 + fi);
        float room_ = max(profile(y) - 0.045, 0.0);
        float x = sin(cycle * 5.3 + fi * 2.1) * room_ * 0.55;
        float size = (0.022 + 0.024 * hash11(fi + 11.0)) * param2 * (0.85 + 0.2 * sin(cycle * 6.2831 + fi));
        vec2 at = vec2(x, y);
        vec2 pull = clamp(m, vec2(-0.1, -0.22), vec2(0.1, 0.27)) - at;
        at += pull * exp(-dot(m - at, m - at) * 28.0) * touch * 0.75;
        blobs[i] = vec3(at, size);
    }
    blobs[7] = vec3(0.012 * sin(t * 0.21), -0.265, 0.075 * param2);
    blobs[8] = vec3(-0.006 * sin(t * 0.17), 0.318, 0.036 * param2);

    // wall and table in a dim room, coloured by the lamp
    float table = -0.447;
    vec3 col = vec3(0.016, 0.012, 0.02) + color1.rgb * exp(-length((uv - vec2(0.0, -0.05)) * vec2(0.9, 1.15)) * 3.6) * 0.2;
    col *= 0.92 + 0.16 * fbm(uv * 3.0);
    float breathe = 0.94 + 0.12 * vnoise(vec2(t * 0.4, 5.0));
    // a soft spot of light on the wall wherever the pointer is
    col += (color2.rgb * 0.5 + 0.06) * exp(-dot(uv - m, uv - m) * 30.0) * touch * 0.22;
    if (p.y < table) {
        float below = table - p.y;
        float grain = fbm(vec2(p.x * 2.2 / (below + 0.18), below * 28.0));
        vec3 wood = vec3(0.045, 0.022, 0.012) * (0.5 + grain);
        wood += color2.rgb * exp(-length(vec2(p.x * 0.75, below * 3.6)) * 6.5) * 0.45 * breathe;
        float cover;
        vec2 mirrored = vec2(p.x + (grain - 0.5) * 0.012, table + below * 1.15);
        vec3 reflection = lamp(mirrored, cover);
        col = mix(wood, wood * 0.6 + reflection, cover * 0.28 * exp(-below * 9.0));
    }
    float cover;
    vec3 body = lamp(p, cover);
    col = mix(col, body * breathe, cover);
    // glow in the air around the bottle
    col += mix(color1.rgb, color2.rgb, 0.35) * exp(-max(abs(p.x) - profile(clamp(p.y, -0.23, 0.3)), 0.0) * 22.0)
           * smoothstep(-0.34, -0.2, p.y) * smoothstep(0.42, 0.2, p.y) * 0.075 * (1.0 - cover) * breathe;
    // fine dither keeps the dim gradients free of steps
    col += (hash21(fragCoord) - 0.5) / 180.0;
    color = vec4(col, 1.0);
}
