// A flight through a star forming nebula: three rendered volumes (tools/scenes/deep-nebula.py)
// moving against each other, with stars in the space between them.
layout(binding = 1) uniform sampler2D tex0; // far glowing gas
layout(binding = 2) uniform sampler2D tex1; // top: dust pillars, bottom: near veils

// picture coordinates of one layer; nearer layers move and grow more
vec2 layer(vec2 fragCoord, float depth) {
    vec2 uv = fragCoord / resolution - 0.5;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv *= vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0));
    float t = time * param2 * 1.7;
    float zoom = 1.08 + 0.045 * depth + sin(t * 0.055) * 0.038 * depth;
    vec2 drift = vec2(sin(t * 0.071), sin(t * 0.049 + 1.3)) * vec2(0.026, 0.015) + (mouse - 0.5) * vec2(-0.03, 0.02) * param3;
    uv = uv / zoom + drift * depth * 0.7;
    return vec2(uv.x, -uv.y) + 0.5;
}

vec3 starColor(float h) {
    return mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.82, 0.6), smoothstep(0.25, 0.9, h));
}

vec3 stars(vec2 uv, float cells, float share, float size, float seed) {
    vec2 g = vec2(uv.x * 1.7778, uv.y) * cells;
    vec2 id = floor(g);
    if (hash21(id + seed) > share)
        return vec3(0.0);
    vec2 d = (fract(g) - 0.25 - 0.5 * hash22(id + seed * 3.0)) / cells * resolution.y;
    float h = hash21(id + seed * 7.0);
    float bright = 0.25 + 1.6 * h * h * h * h;
    float twinkle = 0.9 + 0.1 * sin(time * (0.7 + 2.0 * h) + h * 60.0);
    float core = exp(-dot(d, d) / (size * size * (0.35 + h)));
    return starColor(hash21(id + seed * 11.0)) * core * bright * twinkle;
}

// the few bright young stars, with the cross a telescope draws around them
vec3 beacon(vec2 uv, vec2 at, float power, vec3 tint) {
    vec2 d = (uv - at) * vec2(1.7778, 1.0);
    float r = length(d);
    float core = exp(-r * r * 90000.0) * 1.4 + exp(-r * 70.0) * 0.28;
    vec2 a = abs(d);
    float spikes = exp(-a.y * 900.0) * exp(-a.x * 26.0) + exp(-a.x * 900.0) * exp(-a.y * 26.0);
    return tint * (core + spikes * 0.45) * power * (0.94 + 0.06 * sin(time * 1.3 + at.x * 40.0));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 far_ = layer(fragCoord, 0.25), mid = layer(fragCoord, 0.8), near_ = layer(fragCoord, 1.8);
    vec3 col = texture(tex0, far_).rgb;
    // the gas glows a little brighter and dimmer, very slowly
    float breath = vnoise(far_ * 3.0 + time * 0.025);
    col *= 0.9 + 0.22 * breath * param1;
    float veil = 1.0 - smoothstep(0.05, 0.75, dot(col, vec3(0.3, 0.55, 0.15))) * 0.6;
    col += stars(layer(fragCoord, 0.35), 150.0, 0.13, 0.75, 3.0) * veil * param4;
    col += stars(layer(fragCoord, 0.5), 55.0, 0.1, 1.15, 17.0) * param4 * 0.8;
    col += beacon(far_, vec2(0.318, 0.37), 0.85, vec3(1.0, 0.88, 0.72));
    col += beacon(far_, vec2(0.345, 0.41), 0.4, vec3(0.85, 0.9, 1.0));
    col += beacon(far_, vec2(0.825, 0.585), 0.75, vec3(0.72, 0.86, 1.0));

    vec4 dust = texture(tex1, vec2(mid.x, clamp(mid.y, 0.002, 0.998) * 0.5));
    col = col * (1.0 - dust.a) + dust.rgb * (0.95 + 0.15 * vnoise(mid * 6.0 - time * 0.04) * param1);
    col += stars(layer(fragCoord, 1.2), 17.0, 0.07, 1.7, 41.0) * param4;
    col += beacon(layer(fragCoord, 1.2), vec2(0.62, 0.16), 0.55, vec3(0.8, 0.88, 1.0));
    col += beacon(layer(fragCoord, 1.2), vec2(0.09, 0.2), 0.35, vec3(1.0, 0.85, 0.65));

    vec4 front = texture(tex1, vec2(near_.x, 0.5 + clamp(near_.y, 0.002, 0.998) * 0.5));
    col = col * (1.0 - front.a) + front.rgb;
    // fine grain hides banding in the soft gradients
    col += (hash21(fragCoord) - 0.5) / 160.0;
    fragColor = vec4(col, 1.0);
}
