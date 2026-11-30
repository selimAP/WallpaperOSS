// Pre-rendered attic (tools/scenes/attic-observatory.py) with live candle light, stars and dust.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: flames

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

float flicker(float seed) {
    return vnoise(vec2(time * 7.0, seed)) * 0.65 + vnoise(vec2(time * 17.0, seed + 5.0)) * 0.35 - 0.5;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.008, 0.006) * param2 * (nearness - 0.25);
    vec4 aux = texture(tex1, uv);

    // the flames themselves sway a little
    uv.x += aux.g * flicker(3.0) * 0.0025;
    vec3 col = texture(tex0, uv).rgb;

    // warm light breathing around lamp and candles
    vec2 p = vec2(uv.x * 16.0 / 9.0, uv.y);
    float lamp = exp(-length(p - vec2(0.146 * 1.7778, 0.60)) * 4.5);
    float candle = exp(-length(p - vec2(0.078 * 1.7778, 0.63)) * 5.5);
    float warm = clamp((col.r - col.b) * 3.0 + 0.25, 0.0, 1.0);
    col *= 1.0 + param1 * warm * (lamp * flicker(11.0) * 0.55 + candle * flicker(23.0) * 0.65);

    // twinkling stars and a rare shooting star behind the window
    float sky = (1.0 - step(0.01, aux.r)) * smoothstep(0.02, 0.1, col.b)
              * step(0.34, uv.x) * step(uv.x, 0.69) * step(0.17, uv.y) * step(uv.y, 0.61);
    float bright = smoothstep(0.42, 0.85, dot(col, vec3(0.333)));
    col *= 1.0 + sky * bright * 0.5 * (vnoise(uv * 55.0 + vec2(time * 1.3, -time * 0.9)) * 2.0 - 1.0);
    float cycle = floor(time / 11.0), t = fract(time / 11.0) * 11.0;
    if (t < 1.1) {
        vec2 from = vec2(0.66 + 0.4 * hash11(cycle), 0.2 + 0.12 * hash11(cycle + 3.0));
        vec2 dir = normalize(vec2(-1.0, 0.35 + 0.3 * hash11(cycle + 7.0)));
        vec2 rel = p - from - dir * t * 0.55;
        float along = dot(rel, -dir), across = abs(rel.x * dir.y - rel.y * dir.x);
        float trail = step(0.0, along) * exp(-along * 22.0) * exp(-across * across * 900000.0);
        col += sky * trail * sin(t / 1.1 * 3.14159) * vec3(0.9, 0.95, 1.0);
    }

    // dust drifting through the moonlight
    float beam = exp(-wSq((p.x - 0.98 - (uv.y - 0.5) * 0.12) * 4.2)) * smoothstep(0.2, 0.55, uv.y);
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        vec2 g = p * (24.0 + fi * 17.0) + vec2(time * (0.10 + 0.05 * fi), -time * (0.16 + 0.04 * fi));
        g.x += sin(g.y * 0.7 + time * 0.3) * 0.4;
        vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id + fi * 7.0);
        float mote = exp(-dot(f, f) * 260.0) * step(0.78, hash21(id + fi * 13.0));
        float shine = 0.5 + 0.5 * sin(time * 0.9 + hash21(id) * 20.0);
        col += mote * shine * beam * param3 * vec3(0.55, 0.65, 0.9) * 0.45;
    }
    fragColor = vec4(col, 1.0);
}
