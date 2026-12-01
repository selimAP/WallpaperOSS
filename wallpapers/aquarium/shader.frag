// Rendered planted aquarium (tools/scenes/aquarium.py, fish-sprites.py) brought to life.
layout(binding = 1) uniform sampler2D tex0; // photographic render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: plants
layout(binding = 3) uniform sampler2D tex2; // fish atlas: 8 species x 7 views (side, facing left .. head on)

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

// The fish in drawing order, far to near: species, school, depth.
void resident(int i, out float kind, out float school) {
    if (i < 6) { kind = 0.0; school = 0.0; }
    else if (i < 9) { kind = 6.0; school = 1.0; }
    else if (i < 11) { kind = 1.0; school = 2.0; }
    else if (i < 17) { kind = 5.0; school = 3.0; }
    else if (i < 20) { kind = 7.0; school = 4.0; }
    else if (i < 22) { kind = 3.0; school = 5.0; }
    else if (i < 28) { kind = 0.0; school = 6.0; }
    else if (i < 30) { kind = 4.0; school = 7.0; }
    else if (i < 31) { kind = 2.0; school = 8.0; }
    else if (i < 32) { kind = 1.0; school = 9.0; }
    else { kind = 6.0; school = 10.0; }
}

// middle of a school's slow patrol: x, y, reach, period in seconds
vec4 route(float school) {
    if (school < 0.5) return vec4(0.46, 0.27, 0.34, 71.0);
    if (school < 1.5) return vec4(1.35, 0.2, 0.28, 63.0);
    if (school < 2.5) return vec4(0.95, 0.36, 0.5, 127.0);
    if (school < 3.5) return vec4(1.22, 0.38, 0.38, 83.0);
    if (school < 4.5) return vec4(0.72, 0.815, 0.45, 97.0);
    if (school < 5.5) return vec4(0.5, 0.46, 0.34, 113.0);
    if (school < 6.5) return vec4(1.1, 0.54, 0.52, 67.0);
    if (school < 7.5) return vec4(0.7, 0.17, 0.62, 47.0);
    if (school < 8.5) return vec4(0.62, 0.66, 0.46, 101.0);
    if (school < 9.5) return vec4(1.42, 0.45, 0.3, 131.0);
    return vec4(0.32, 0.4, 0.3, 59.0);
}

float cellSize(float kind) {
    if (kind < 0.5) return 0.095;
    if (kind < 1.5) return 0.27;
    if (kind < 2.5) return 0.23;
    if (kind < 3.5) return 0.25;
    if (kind < 4.5) return 0.105;
    if (kind < 5.5) return 0.1;
    if (kind < 6.5) return 0.11;
    return 0.125;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    vec2 look = mouse - 0.5;
    float nearness = texture(tex1, uv).r;
    uv += look * vec2(-0.01, 0.006) * param4 * (nearness - 0.4);

    // the thin leaves lean gently with the current, their feet stay put
    float plant = texture(tex1, uv).g;
    uv.x += plant * sin(time * 0.55 + uv.x * 4.0 + uv.y * 2.0) * 0.0016 * (1.1 - uv.y) * param2;

    vec3 col = texture(tex0, uv).rgb;
    float depthHere = texture(tex1, uv).r;
    vec2 p = vec2(uv.x * 16.0 / 9.0, uv.y);

    // light patterns from the surface on the ground, stones and leaves
    float surface = step(0.02, depthHere);
    vec2 floorP = vec2((p.x - 0.89) * (2.6 - depthHere * 1.6), p.y * 2.4 + depthHere * 3.0);
    col += col * caustics(floorP * 4.2) * surface * smoothstep(0.25, 0.85, uv.y) * 0.75 * param3;
    // shafts of light
    float slant = p.x - uv.y * 0.28;
    float shaft = vnoise(vec2(slant * 7.0, time * 0.16)) * vnoise(vec2(slant * 17.0 + 5.0, time * 0.22));
    col += vec3(0.22, 0.62, 0.7) * pow(shaft, 2.0) * (1.0 - smoothstep(0.1, 0.85, uv.y)) * 0.55 * param3;

    // The fish patrol slowly and turn through the view towards us at the ends of their way.
    // Close to the pointer they turn their heads to look at it.
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 target = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    vec2 screen = vec2(uv.x * 1.7778, uv.y);
    for (int i = 0; i < 34; ++i) {
        float fi = float(i);
        if (hash11(fi * 11.3 + 0.7) > param1)
            continue;
        float kind, school;
        resident(i, kind, school);
        float order = fi / 33.0;
        float z = mix(0.5, 0.88, order);
        float h = hash11(fi * 7.31 + 1.0), h2 = hash11(fi * 3.77 + 9.0), h3 = hash11(fi * 5.13 + 17.0);
        vec4 way = route(school);
        float turnRate = 6.2832 / way.w;
        float a = time * turnRate + school * 2.4 + (h - 0.5) * 0.55;
        float size = cellSize(kind) * mix(0.62, 1.12, order) * (0.88 + 0.24 * h3);
        bool grazing = kind > 6.5;
        vec2 spread = vec2(h2 - 0.5, h3 - 0.5) * vec2(0.24, grazing ? 0.015 : 0.14);
        vec2 at = vec2(way.x + sin(a) * way.z, way.y + sin(a * 0.5 + school) * (grazing ? 0.004 : 0.055)) + spread;
        at += vec2(sin(time * 0.23 + fi * 1.7), sin(time * 0.31 + fi * 2.9) * (grazing ? 0.1 : 1.0)) * 0.012;
        at += (mouse - 0.5) * vec2(-0.03, 0.02) * param4 * order;
        // most pixels are nowhere near this fish; nothing else needs computing for them
        vec2 d = screen - at;
        if (abs(d.x) > size * 0.6 || abs(d.y) > size * 0.6)
            continue;
        float heading = clamp(cos(a) * 2.6, -1.0, 1.0); // -1 left, 1 right, 0 towards us
        float pitch = cos(a * 0.5 + school) * (grazing ? 0.0 : 0.06) * heading;
        vec2 gaze = target - at;
        float interest = exp(-dot(gaze, gaze) * 11.0) * touch;
        // a fish never turns right round against its own way, it faces us instead
        float wanted = clamp(gaze.x * 6.0, -1.0, 1.0);
        wanted *= wanted * heading < 0.0 ? 1.0 - smoothstep(0.1, 0.6, abs(heading)) : 1.0;
        heading = mix(heading, wanted, interest);
        pitch = mix(pitch, clamp(atan(gaze.y, abs(gaze.x) + 0.1), -0.45, 0.45) * (grazing ? 0.35 : 1.0) * sign(wanted + 0.001), interest);

        d = wRot(-pitch) * d;
        vec2 s = d / size + 0.5;
        if (heading > 0.0)
            s.x = 1.0 - s.x;
        // the tail beats; from the side this mostly shows as it swinging nearer and further
        float tail = smoothstep(0.45, 0.95, s.x);
        float beat = sin(time * (4.0 + 3.0 * h) - s.x * 5.0 + fi * 2.0);
        s.x += beat * 0.02 * tail * tail * abs(heading);
        s.y += beat * 0.006 * tail * tail;
        if (s.x < 0.004 || s.x > 0.996 || s.y < 0.004 || s.y > 0.996)
            continue;
        float view = acos(clamp(abs(heading), 0.0, 1.0)) / 1.5708 * 6.0;
        float first = min(floor(view), 5.0), blend = smoothstep(0.3, 0.7, view - first);
        float bias = (1.0 - order) * 1.5 - 0.5;
        vec2 cells = vec2(7.0, 8.0);
        // one picture is enough except while the fish passes from one view to the next
        vec2 cellAt = (vec2(first + step(0.5, blend), kind) + s) / cells;
        vec4 f = texture(tex2, cellAt, bias);
        if (blend > 0.001 && blend < 0.999)
            f = mix(texture(tex2, (vec2(first, kind) + s) / cells, bias),
                    texture(tex2, (vec2(first + 1.0, kind) + s) / cells, bias), blend);
        f *= 1.0 - smoothstep(z - 0.01, z + 0.02, depthHere);
        // derivatives are undefined along the sprite's border, so fade it out there
        vec2 border = smoothstep(vec2(0.0), vec2(0.04), min(s, 1.0 - s));
        f *= border.x * border.y;
        // distance fades into the water colour
        float clarity = mix(0.28, 1.0, smoothstep(0.0, 0.85, order));
        vec3 water = vec3(0.015, 0.21, 0.3);
        vec3 lit = f.rgb * (0.7 + 0.5 * (1.0 - at.y)) * (1.0 + (f.a > 0.01 ? 0.4 * caustics(screen * 9.0) : 0.0));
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
