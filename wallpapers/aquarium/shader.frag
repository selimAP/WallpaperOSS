// Rendered planted aquarium (tools/scenes/aquarium.py, fish-sprites.py) brought to life.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: plants
layout(binding = 3) uniform sampler2D tex2; // 2 x 2 fish atlas, facing left

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

float caustics(vec2 p) {
    float t = time * 0.55;
    vec2 w = p + vec2(vnoise(p * 0.9 + t * 0.4), vnoise(p * 0.9 - t * 0.33 + 7.0)) * 1.5;
    float a = abs(vnoise(w * 1.6 + vec2(t * 0.5, 0.0)) - 0.5);
    float b = abs(vnoise(w * 2.1 - vec2(0.0, t * 0.6) + 11.0) - 0.5);
    return pow(clamp(1.0 - (a + b) * 2.3, 0.0, 1.0), 4.0);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    vec2 look = mouse - 0.5;
    float nearness = texture(tex1, uv).r;
    uv += look * vec2(-0.01, 0.006) * param4 * (nearness - 0.4);

    // leaves sway in the current, more the higher they are
    float plant = texture(tex1, uv).g;
    float sway = sin(time * 0.9 + uv.y * 7.0 + uv.x * 11.0) + 0.5 * sin(time * 1.7 + uv.y * 17.0 - uv.x * 5.0);
    uv.x += plant * sway * 0.0035 * (1.15 - uv.y) * param2;
    // the water itself refracts a little
    uv += (vec2(vnoise(uv * 5.0 + time * 0.35), vnoise(uv * 5.0 - time * 0.3 + 4.0)) - 0.5) * 0.0022;

    vec3 col = texture(tex0, uv).rgb;
    float depthHere = texture(tex1, uv).r;
    vec2 p = vec2(uv.x * 16.0 / 9.0, uv.y);

    // light patterns from the surface on the ground, stones and leaves
    float surface = step(0.02, depthHere);
    vec2 floorP = vec2((p.x - 0.89) * (2.6 - depthHere * 1.6), p.y * 2.4 + depthHere * 3.0);
    col += col * caustics(floorP * 4.2) * surface * smoothstep(0.25, 0.85, uv.y) * 1.1 * param3;
    // shafts of light
    float slant = p.x - uv.y * 0.28;
    float shaft = vnoise(vec2(slant * 7.0, time * 0.16)) * vnoise(vec2(slant * 17.0 + 5.0, time * 0.22));
    col += vec3(0.22, 0.62, 0.7) * pow(shaft, 2.0) * (1.0 - smoothstep(0.1, 0.85, uv.y)) * 0.55 * param3;

    // fish, back to front; each swims at its own depth and hides behind nearer things
    vec2 screen = vec2(uv.x * 16.0 / 9.0, uv.y);
    float count = floor(18.0 * param1);
    for (int i = 0; i < 36; ++i) {
        float fi = float(i);
        if (fi >= count)
            break;
        float order = fi / max(count - 1.0, 1.0);
        float h = hash11(fi * 7.31 + 1.0), h2 = hash11(fi * 3.77 + 9.0), h3 = hash11(fi * 5.13 + 17.0);
        // mostly a school of small tetras, a few larger fish
        float kind = fract(fi * 0.381 + 0.1) < 0.55 ? 0.0 : 1.0 + mod(floor(fi * 1.7), 3.0);
        float z = mix(0.52, 0.86, order);
        float size = (kind < 0.5 ? 0.13 : kind < 1.5 ? 0.27 : 0.24) * mix(0.55, 1.15, order) * (0.85 + 0.3 * h3);
        float dir = h > 0.5 ? 1.0 : -1.0;
        float speed = (0.025 + 0.045 * h2) * (kind < 0.5 ? 1.4 : 0.8);
        float span = 2.4;
        float travel = fract(h * 7.0 + time * speed / span * dir + 0.06 * sin(time * 0.21 + fi));
        vec2 at = vec2(travel * span - 0.31, 0.16 + 0.56 * h2);
        at.y += sin(time * (0.35 + h3 * 0.4) + fi * 2.0) * 0.035 + (h3 - 0.5) * 0.08;
        at += look * vec2(-0.03, 0.02) * param4 * order;
        vec2 s = (screen - at) / size + 0.5;
        if (dir > 0.0)
            s.x = 1.0 - s.x;
        if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0)
            continue;
        float tail = smoothstep(0.25, 1.0, s.x);
        s.y += sin(s.x * 6.0 - time * (5.0 + 3.0 * h) + fi) * 0.028 * tail * tail;
        s = clamp(s, 0.004, 0.996);
        vec2 cell = vec2(mod(kind, 2.0), floor(kind / 2.0));
        vec4 f = texture(tex2, (cell + s) * 0.5, (1.0 - order) * 1.4 - 0.3);
        f *= 1.0 - smoothstep(z - 0.01, z + 0.02, depthHere);
        // derivatives are undefined along the sprite's border, so fade it out there
        vec2 border = smoothstep(vec2(0.0), vec2(0.04), min(s, 1.0 - s));
        f *= border.x * border.y;
        // distance fades into the water colour
        float clarity = mix(0.3, 1.0, order);
        vec3 water = vec3(0.015, 0.21, 0.3);
        vec3 lit = f.rgb * (0.72 + 0.5 * (1.0 - at.y)) * (1.0 + 0.5 * caustics(screen * 9.0));
        col = col * (1.0 - f.a) + mix(water * f.a, lit, clarity);
    }

    // air stones: two streams of bubbles
    for (int i = 0; i < 26; ++i) {
        float fi = float(i);
        float stream = step(13.0, fi);
        float t = fract(time * (0.11 + 0.05 * hash11(fi)) + hash11(fi * 3.0));
        vec2 at = vec2(mix(0.47, 1.43, stream) + sin(time * 2.0 + fi * 4.0) * 0.008 * (0.3 + t) + (hash11(fi * 9.0) - 0.5) * 0.05 * t,
                       mix(0.78, 0.74, stream) - t * 0.82);
        float r = 0.0022 + 0.0048 * hash11(fi * 5.0) * (0.5 + t);
        float d = length(screen - at) / r;
        if (d > 1.25)
            continue;
        float rim = smoothstep(0.45, 0.95, d) * (1.0 - smoothstep(0.95, 1.2, d));
        float glint = exp(-dot((screen - at) / r + vec2(0.35, 0.35), (screen - at) / r + vec2(0.35, 0.35)) * 14.0);
        col += (vec3(0.4, 0.72, 0.8) * rim * 0.5 + glint * 0.8);
    }

    // drifting particles
    vec2 g = p * 30.0 + vec2(time * 0.12 + sin(p.y * 4.0 + time * 0.1), -time * 0.05);
    vec2 id = floor(g), q = fract(g) - 0.2 - 0.6 * hash22(id);
    col += vec3(0.5, 0.75, 0.75) * exp(-dot(q, q) * 420.0) * step(0.86, hash21(id + 5.0)) * 0.16;
    fragColor = vec4(col, 1.0);
}
