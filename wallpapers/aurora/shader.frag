// Aurora: northern lights over layered mountains and a quiet lake.
float ridgeLine(float x, float seed, float scale) {
    return vnoise(vec2(x * scale, seed)) * 0.6 + vnoise(vec2(x * scale * 3.1, seed + 3.0)) * 0.28
         + vnoise(vec2(x * scale * 9.0, seed + 7.0)) * 0.12;
}

vec3 sky(vec2 p, float t) {
    vec3 col = mix(vec3(0.015, 0.075, 0.13), vec3(0.004, 0.008, 0.03), smoothstep(0.0, 0.75, p.y));

    vec2 g = p * 70.0;
    vec2 id = floor(g);
    float h = hash21(id);
    if (h > 0.9) {
        float tw = 0.7 + 0.3 * sin(t * (1.0 + 4.0 * fract(h * 71.0)) + h * 90.0);
        col += vec3(0.75, 0.82, 1.0) * smoothstep(0.14, 0.0, length(fract(g) - 0.2 - 0.6 * hash22(id))) * tw * (0.3 + fract(h * 37.0));
    }

    for (int i = 0; i < 3; ++i) {
        float k = float(i);
        float x = p.x * (1.1 + k * 0.35) + k * 3.7;
        float wave = fbm(vec2(x * 0.9 + t * 0.035, t * 0.05 + k * 5.0));
        float base = 0.17 + k * 0.1 + (wave - 0.5) * 0.45;
        float d = p.y - base;
        float curtain = d > 0.0 ? exp(-d * (5.5 - k)) : exp(d * 38.0);
        float rays = vnoise(vec2(x * 16.0 + wave * 9.0 - t * 0.25, t * 0.12 + k));
        rays = 0.25 + 1.1 * rays * rays;
        float presence = smoothstep(0.2, 0.75, vnoise(vec2(x * 0.8 - t * 0.05, k * 9.0 + t * 0.03)));
        vec3 tint = mix(color1.rgb, color2.rgb, clamp(d * 3.2 + k * 0.12, 0.0, 1.0));
        col += tint * curtain * rays * presence * (0.62 - k * 0.12) * param1;
    }
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = vec2((fragCoord.x - 0.5 * iResolution.x) / iResolution.y, fragCoord.y / iResolution.y);
    float t = time;
    float water = 0.24;
    float par = (mouse.x - 0.5) * 0.03;
    bool reflected = uv.y < water;
    vec2 p = uv;
    if (reflected) {
        float depth = water - uv.y;
        p.y = water + depth * 1.15;
        p.x += sin(depth * 260.0 / (1.0 + depth * 8.0) - t * 1.3 + vnoise(uv * vec2(9.0, 40.0)) * 3.0) * 0.006 * (0.3 + depth * 4.0);
    }
    vec3 col = sky(vec2(p.x + par * 0.3, p.y - water), t);

    float h = p.y - water;
    float far = 0.05 + ridgeLine(p.x + par, 2.0, 1.7) * 0.2;
    if (h < far)
        col = mix(vec3(0.014, 0.04, 0.065), col, 0.18) + color1.rgb * 0.035 * smoothstep(far - 0.07, far, h);
    float near = 0.005 + ridgeLine(p.x + par * 2.5, 11.0, 2.6) * 0.1;
    float tree = abs(fract(p.x * 55.0 + vnoise(vec2(p.x * 20.0, 1.0))) - 0.5) * 2.0;
    near += (1.0 - tree) * 0.028 * (0.4 + vnoise(vec2(floor(p.x * 55.0), 3.0)));
    if (h < near)
        col = vec3(0.003, 0.009, 0.016);

    if (reflected) {
        col *= 0.62;
        col += vec3(0.004, 0.012, 0.022);
        col += color1.rgb * 0.05 * smoothstep(0.6, 1.0, vnoise(vec2(uv.x * 7.0 + t * 0.1, uv.y * 130.0))) * param1;
    }
    color = vec4(col, 1.0);
}
