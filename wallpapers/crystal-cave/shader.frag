// Rendered crystal cavern (tools/scenes/crystal-cave.py) with living light and water.
layout(binding = 1) uniform sampler2D tex0; // rendered cave
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: crystals (1 violet, 0.5 teal), b: water

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.008, 0.005) * (nearness - 0.4);
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float water = smoothstep(0.5, 1.0, aux.b);

    // still water: slow swell, rings from falling drops and from the pointer
    float rings = 0.0;
    vec2 bend = vec2(vnoise(vec2(p.x * 11.0, p.y * 38.0 - time * 0.5)) - 0.5,
                     vnoise(vec2(p.x * 8.0 + 5.0, p.y * 26.0 + time * 0.35)) - 0.5) * 0.0032;
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float period = 2.7 + fi * 1.1;
        float slot = floor(time / period + fi * 0.4), age = fract(time / period + fi * 0.4);
        vec2 at = vec2(0.55 + 0.7 * hash11(slot * 3.1 + fi * 17.0), 0.7 + 0.24 * hash11(slot * 5.3 + fi));
        float d = length((p - at) * vec2(1.0, 2.9)) - age * 0.38;
        float ring = sin(d * 150.0) * exp(-d * d * 900.0) * (1.0 - age) * (1.0 - age) * param2;
        bend.y += ring * 0.005;
        rings += max(ring, 0.0);
        // the falling drop itself
        float fall = clamp((age - 0.86) / 0.14, 0.0, 1.0);
        float nslot = slot + 1.0;
        vec2 next = vec2(0.55 + 0.7 * hash11(nslot * 3.1 + fi * 17.0), 0.7 + 0.24 * hash11(nslot * 5.3 + fi));
        vec2 q = p - vec2(next.x, mix(0.12, next.y, fall * fall));
        rings += exp(-q.x * q.x * 500000.0 - q.y * q.y * 4000.0) * step(0.001, fall) * 0.8 * param2;
    }
    float md = length((p - m) * vec2(1.0, 2.9));
    float wake = sin(md * 95.0 - time * 7.0) * exp(-md * 8.0) * smoothstep(0.0, 0.03, md) * touch;
    bend.y += wake * 0.008;
    vec2 moved = uv + bend;
    if (water > 0.0 && texture(tex1, moved).b > 0.5)
        uv = moved;
    vec3 col = texture(tex0, uv).rgb;

    float crystal = smoothstep(0.2, 0.45, aux.g);
    float violet = smoothstep(0.62, 0.95, aux.g);
    // water mirrors the crystals, so reflections follow their pulse as well
    float lum = dot(col, vec3(0.25, 0.55, 0.2));
    float mirrored = water * smoothstep(0.08, 0.4, lum);
    float side = col.g > col.r * 1.35 ? 0.0 : 1.0;
    float which = mix(side, violet, crystal);
    float glowing = max(crystal, mirrored);

    // every cluster breathes in its own rhythm, a wave of light follows the pointer
    float group = vnoise(p * 3.4 + 7.0);
    float breath = 0.5 + 0.5 * sin(time * 0.75 + group * 14.0 + which * 2.6);
    float close = exp(-dot(p - m, p - m) * 16.0) * touch;
    float travel = pow(0.5 + 0.5 * sin(length(p - m) * 26.0 - time * 5.0), 6.0) * exp(-length(p - m) * 3.2) * touch;
    float power = 0.56 + 0.26 * breath * param1 + (close * 0.2 + travel * 0.2) * param1;
    vec3 chosen = mix(color2.rgb, color1.rgb, which);
    vec3 tinted = chosen * lum * 1.55 + vec3(pow(lum, 3.0)) * 0.55;
    col = mix(col, mix(col, tinted, 0.5) * power, glowing);
    // light running through the inside of the crystals
    float inner = fbm(vec2(p.x * 17.0 + p.y * 6.0, p.y * 9.0 - time * 0.28));
    col += chosen * crystal * smoothstep(0.52, 0.85, inner) * (0.14 + close * 0.18) * param1;
    // the rock catches the light near the pointer
    col += texture(tex0, uv).rgb * mix(color1.rgb, color2.rgb, 0.5) * close * (1.0 - crystal) * 1.3;

    // glints on the facets
    vec2 g = p * 55.0;
    vec2 id = floor(g), f = fract(g) - 0.25 - 0.5 * hash22(id);
    float flash = pow(max(sin(time * (0.5 + hash21(id)) + hash21(id + 3.0) * 40.0), 0.0), 30.0);
    float star = exp(-dot(f, f) * 90.0) + 0.5 * (exp(-abs(f.x) * 40.0 - abs(f.y) * 6.0) + exp(-abs(f.y) * 40.0 - abs(f.x) * 6.0));
    col += vec3(0.85, 0.92, 1.0) * star * flash * step(0.72, hash21(id + 9.0)) * crystal * smoothstep(0.3, 0.7, lum) * param2;
    col += chosen * rings * water * 0.14;

    // mist over the water and dust glittering in the light
    float mist = fbm(vec2(p.x * 2.4 - time * 0.03, p.y * 6.0 + time * 0.012));
    col += mix(color1.rgb, color2.rgb, vnoise(p * 2.0 + time * 0.04)) * smoothstep(0.45, 0.8, mist)
           * exp(-wSq((uv.y - 0.57) / 0.09)) * 0.12;
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        vec2 at = p - (p - m) / (length(p - m) + 0.03) * close * 0.05;
        vec2 h = at * (14.0 + fi * 12.0) + vec2(time * (0.12 - fi * 0.2), -time * 0.08);
        h.x += sin(h.y * 0.8 + time * 0.3) * 0.3;
        vec2 hid = floor(h), hf = fract(h) - 0.2 - 0.6 * hash22(hid + fi * 11.0);
        float lit = smoothstep(0.35, 0.75, vnoise(p * 3.0 + time * 0.1)) + close * 2.0;
        col += chosen * exp(-dot(hf, hf) * 300.0) * step(0.75, hash21(hid + 5.0)) * lit * 0.4;
    }
    fragColor = vec4(col, 1.0);
}
