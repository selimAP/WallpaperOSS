// Rainy window at night: blurred city lights with drops running down the glass.
vec3 bokeh(vec2 uv, float blur) {
    vec3 col = mix(vec3(0.075, 0.04, 0.11), vec3(0.015, 0.025, 0.065), smoothstep(-0.4, 0.5, uv.y));
    // wide glow of the streets below
    col += color1.rgb * 0.2 * exp(-3.0 * length((uv - vec2(-0.45, -0.38)) * vec2(0.8, 1.5)));
    col += color2.rgb * 0.18 * exp(-3.0 * length((uv - vec2(0.55, -0.22)) * vec2(0.9, 1.4)));
    for (int layer = 0; layer < 3; ++layer) {
        float k = float(layer);
        float scale = 4.0 + k * 2.5;
        vec2 g = uv * scale + vec2(k * 17.3 + time * 0.01 * (k + 1.0), k * 5.1);
        vec2 base = floor(g);
        for (int x = -1; x <= 0; ++x) {
            for (int y = -1; y <= 0; ++y) {
                vec2 id = base + vec2(float(x), float(y)) + step(0.5, fract(g));
                float h = hash21(id + k * 100.0);
                float height = id.y / scale;
                if (h < 0.5 + 0.9 * clamp(height, 0.0, 0.5))
                    continue;
                vec2 center = id + 0.2 + 0.6 * hash22(id);
                float radius = (0.17 + 0.28 * hash11(h * 31.0)) * (blur > 0.5 ? 1.0 : 0.7);
                float d = length(g - center);
                float disc = smoothstep(radius, radius - (blur > 0.5 ? 0.12 : 0.04), d);
                float rim = disc * smoothstep(radius * 0.55, radius, d);
                float pick = fract(h * 17.0);
                vec3 tint = pick < 0.4 ? color1.rgb : pick < 0.75 ? color2.rgb : vec3(1.0, 0.66, 0.3);
                float flicker = 0.85 + 0.15 * sin(time * (0.4 + h) + h * 60.0);
                col += tint * (disc * 0.5 + rim * 0.22) * flicker * (1.0 - k * 0.2);
            }
        }
    }
    return col;
}

// returns drop normal.xy and coverage
vec3 drops(vec2 uv, float scale, float t) {
    vec2 g = uv * scale * vec2(1.6, 1.0);
    float column = floor(g.x);
    g.y += t * (0.25 + 0.3 * hash11(column)) * scale * 0.35 + hash11(column * 7.0) * 10.0;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash21(id);
    if (h < 0.4)
        return vec3(0.0);
    vec2 p = vec2((f.x - (h - 0.77) * 1.1 - 0.06 * sin(g.y * 7.0 + h * 20.0)) / 1.6, f.y + 0.15);
    float d = length(p * vec2(1.25, 0.9));
    float drop = smoothstep(0.17, 0.11, d);
    vec3 result = vec3(p / 0.17 * drop, drop);
    // wet trail of small beads above the drop
    float beadY = fract(g.y * 5.0) - 0.5;
    float bead = smoothstep(0.065, 0.025, length(vec2(p.x, beadY / 6.0))) * step(0.03, p.y) * smoothstep(0.62, 0.1, p.y);
    result += vec3(vec2(p.x, beadY / 6.0) / 0.065 * bead, bead) * (1.0 - drop);
    return result;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    uv += (mouse - 0.5) * 0.015;
    float t = time * param1;

    vec3 d = drops(uv, 3.6, t);
    d += drops(uv + 3.17, 7.0, t * 0.8) * (1.0 - clamp(d.z, 0.0, 1.0));

    // small static droplets that appear and dry up
    vec2 g = uv * 38.0;
    vec2 id = floor(g);
    float h = hash21(id);
    if (h > 1.0 - 0.3 * param2) {
        vec2 p = fract(g) - 0.25 - 0.5 * hash22(id);
        float life = fract(h * 91.0 + time * 0.03);
        float bead = smoothstep(0.2, 0.1, length(p)) * smoothstep(1.0, 0.6, life);
        d += vec3(p / 0.2 * bead, bead) * (1.0 - clamp(d.z, 0.0, 1.0));
    }

    float cover = clamp(d.z, 0.0, 1.0);
    vec3 col = bokeh(uv, 1.0);
    if (cover > 0.01) {
        vec3 lens = bokeh(uv - d.xy * 0.2, 0.0) * 1.5 + 0.025;
        lens *= 1.0 - 0.45 * clamp(dot(d.xy, d.xy), 0.0, 1.0);
        lens += vec3(0.55, 0.65, 0.8) * pow(clamp(dot(d.xy, vec2(-0.5, 0.75)), 0.0, 1.0), 3.0) * 0.8;
        lens += vec3(0.3, 0.35, 0.45) * smoothstep(0.55, 1.0, length(d.xy)) * max(-d.y, 0.0);
        col = mix(col, lens, cover);
    }
    col *= 1.0 - 0.35 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
