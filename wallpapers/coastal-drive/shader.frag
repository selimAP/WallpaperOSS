// Rendered coast road at sunset (tools/scenes/coastal-drive.py) with a living sea and sky.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, b: sea

const vec2 SUN = vec2(0.3155, 0.3277);
const float HORIZON = 0.4789;

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.006, 0.004) * param3 * nearness;
    vec3 aux = texture(tex1, uv).rgb;
    float sea = aux.b;
    float below = max(uv.y - HORIZON, 0.0015);
    // wave coordinates in the plane of the water: rows crowd together at the horizon
    vec2 w = vec2((uv.x - 0.5) / below * 1.6, 0.9 / below);

    // moving waves bend the reflection
    float waveA = vnoise(w * vec2(1.0, 1.6) + vec2(time * 0.35, -time * 0.9));
    float waveB = vnoise(w * vec2(2.7, 4.1) - vec2(time * 0.5, time * 1.4));
    vec2 bend = vec2((waveB - 0.5) * 0.004, (waveA + waveB - 1.0) * 0.006) * min(below * 9.0, 1.0);
    vec2 moved = uv + bend * sea * param1;
    if (texture(tex1, moved).b > 0.5)
        uv = moved;

    // clouds drift very slowly
    float sky = (1.0 - step(0.002, aux.r)) * (1.0 - smoothstep(HORIZON - 0.14, HORIZON - 0.015, uv.y));
    float away = smoothstep(0.03, 0.2, length((uv - SUN) * vec2(1.78, 1.0)));
    vec2 drift = vec2(vnoise(uv * vec2(3.0, 7.0) + vec2(time * 0.03, 0.0)),
                      vnoise(uv * vec2(4.0, 9.0) - vec2(time * 0.022, 3.0))) - 0.5;
    vec3 col = texture(tex0, uv + drift * vec2(0.018, 0.007) * sky * away * param4).rgb;

    // sun glitter on the water
    float path = exp(-wSq((uv.x - SUN.x) / (0.025 + below * 0.55)));
    vec2 g = w * vec2(5.0, 3.0) + vec2(time * 0.4, -time * 1.1);
    vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id);
    float phase = fract(time * (0.7 + hash21(id)) + hash21(id + 7.0));
    float spark = exp(-dot(f * vec2(0.55, 1.5), f * vec2(0.55, 1.5)) * 22.0) * pow(sin(phase * 3.14159), 6.0);
    col += sea * path * spark * step(0.55, hash21(id + 3.0)) * vec3(1.0, 0.84, 0.58) * param2 * 1.3;
    col *= 1.0 + sea * (waveA - 0.5) * 0.14 * min(below * 8.0, 1.0) * param1;

    // glare of the low sun
    vec2 d = (uv - SUN) * vec2(1.7778, 1.0);
    float pulse = 0.9 + 0.1 * vnoise(vec2(time * 0.25, 1.0));
    col += vec3(1.0, 0.66, 0.36) * exp(-length(d) * 6.0) * 0.13 * pulse;
    col += vec3(1.0, 0.75, 0.45) * exp(-abs(d.y) * 180.0) * exp(-abs(d.x) * 7.0) * 0.1 * pulse;

    // two gulls far out
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        float t = fract(time / (53.0 + fi * 19.0) + fi * 0.43);
        vec2 at = vec2(-0.05 + t * 1.0, 0.25 + 0.09 * fi + sin(t * 17.0 + fi) * 0.025);
        vec2 q = (uv - at) * vec2(1.7778, 1.0) / (0.011 - fi * 0.003);
        float flap = sin(time * (4.2 + fi) + fi * 3.0) * 0.45;
        float wing = abs(q.y - abs(q.x) * flap + q.x * q.x * 0.35);
        float bird = (1.0 - smoothstep(0.05, 0.22, wing)) * (1.0 - smoothstep(0.75, 1.0, abs(q.x)));
        col = mix(col, vec3(0.09, 0.055, 0.04), bird * 0.8 * (1.0 - step(0.002, aux.r)));
    }
    fragColor = vec4(col, 1.0);
}
