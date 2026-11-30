// Photographic forest (tools/scenes/autumn-leaves.py) with rendered leaves falling through it.
layout(binding = 1) uniform sampler2D tex0; // forest photograph
layout(binding = 3) uniform sampler2D tex2; // 4 x 4 leaf atlas

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    vec2 look = (mouse - 0.5) * vec2(-1.0, 1.0) * param3;
    uv += look * 0.004;
    vec3 col = texture(tex0, uv).rgb;
    vec2 p = vec2(uv.x * 16.0 / 9.0, uv.y);

    // light of the low sun, slowly breathing, with soft rays between the trunks
    vec2 sun = p - vec2(0.536 * 16.0 / 9.0, 0.427);
    float d = length(sun), angle = atan(sun.y, sun.x);
    float rays = vnoise(vec2(angle * 9.0, time * 0.12)) * 0.6 + vnoise(vec2(angle * 23.0, 4.0 - time * 0.17)) * 0.4;
    col += vec3(1.0, 0.72, 0.38) * exp(-d * 2.6) * (0.06 + 0.2 * rays * rays) * param2;

    // pollen glinting in the backlight
    vec2 g = p * 34.0 + vec2(time * 0.22, sin(time * 0.13) * 1.5 - time * 0.07);
    vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id);
    float glint = 0.5 + 0.5 * sin(time * 1.3 + hash21(id + 3.0) * 30.0);
    col += vec3(1.0, 0.8, 0.5) * exp(-dot(f, f) * 320.0) * step(0.82, hash21(id + 9.0)) * glint * exp(-d * 2.0) * 0.8;

    // three depths of leaves: many small far ones, a few large ones close to the lens
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float scale = 11.0 - fi * 4.2;
        vec2 q = p * scale + look * (0.02 + fi * 0.06);
        float wind = time * (0.12 + 0.08 * fi) * param4;
        q.x -= wind * scale * 0.35 + sin(time * 0.21 + q.y * 0.6 + fi) * 0.35;
        float column = floor(q.x);
        q.y -= time * (0.55 + 0.35 * hash11(column + fi * 31.0)) + hash11(column * 3.1 + fi) * 17.0;
        vec2 cell = vec2(column, floor(q.y));
        float h = hash21(cell + fi * 53.0);
        if (h > param1 * (0.2 - fi * 0.045))
            continue;
        vec2 f2 = fract(q) - 0.5;
        float phase = hash21(cell + 19.0) * 6.2832;
        f2.x += sin(time * (0.9 + h) + phase) * 0.14;
        f2 = wRot(time * (hash21(cell + 5.0) - 0.5) * 2.4 + phase) * f2;
        float flip = cos(time * (1.1 + hash21(cell + 2.0) * 1.7) + phase); // tumbling
        f2.x /= max(abs(flip), 0.16) * sign(flip + 0.0001);
        vec2 s = f2 / (0.34 + 0.2 * hash21(cell + 7.0)) + 0.5;
        if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0)
            continue;
        float index = floor(hash21(cell + 11.0) * 15.99);
        vec2 atlas = (vec2(mod(index, 4.0), floor(index / 4.0)) + s) * 0.25;
        vec4 leaf = texture(tex2, atlas, i == 2 ? 3.0 : i == 1 ? 0.4 : 0.0);
        // derivatives are undefined along the sprite's border, so fade it out there
        vec2 border = smoothstep(vec2(0.0), vec2(0.04), min(s, 1.0 - s));
        leaf *= border.x * border.y;
        // backlit near the sun, shaded elsewhere
        vec3 lit = leaf.rgb * mix(0.4 + 0.25 * abs(flip), 1.25, exp(-d * 2.4));
        col = col * (1.0 - leaf.a) + lit;
    }
    fragColor = vec4(col, 1.0);
}
