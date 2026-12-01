// Black hole: light paths computed in curved space (tools/scenes/blackhole.py), disk animated live.
layout(binding = 1) uniform sampler2D tex0; // first crossing of the disk: radius, cos, sin
layout(binding = 2) uniform sampler2D tex1; // second crossing
layout(binding = 3) uniform sampler2D tex2; // background shift, b: 0 inside the shadow

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.96 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// gas of one ring of the disk; the angle enters through sine and cosine, so there is no seam
float gas(float radius, vec2 dir, float turn, float seed) {
    vec2 d = vec2(dir.x * cos(turn) - dir.y * sin(turn), dir.x * sin(turn) + dir.y * cos(turn));
    float a = vnoise(d * 2.2 + radius * 2.1 + seed);
    float b = vnoise(d * 7.0 + vec2(radius * 6.5, seed * 3.0));
    float c = vnoise(d * 19.0 + vec2(seed, radius * 15.0));
    float lanes = vnoise(vec2(radius * 8.0, seed + a * 2.0));
    return (a * 0.45 + b * 0.35 + c * 0.2) * (0.45 + 1.1 * lanes);
}

// light of the disk where a ray crosses it; returns colour and how much it hides
vec4 disk(vec3 hit, vec3 flare) {
    float present = smoothstep(0.4, 0.85, length(hit.gb * 2.0 - 1.0));
    if (present <= 0.0)
        return vec4(0.0);
    float radius = 2.1 + hit.r * 10.8;
    float body = smoothstep(2.55, 3.3, radius) * smoothstep(12.2, 5.5, radius);
    if (body <= 0.0)
        return vec4(0.0);
    vec2 dir = normalize(hit.gb * 2.0 - 1.0);
    // shear winds the clouds into spirals
    dir = wRot(log(radius) * 3.1) * dir;
    // inner rings turn faster (Kepler); two restarting copies keep the picture from winding up
    float speed = 7.5 * pow(radius, -1.5) * param1;
    float first = fract(time / 20.0), second = fract(time / 20.0 + 0.5);
    float fine = mix(gas(radius, dir, first * 20.0 * speed, 0.0), gas(radius, dir, second * 20.0 * speed, 5.7),
                     abs(first * 2.0 - 1.0));
    float heat = pow(3.1 / max(radius, 3.1), 2.1);
    vec3 tint = mix(color1.rgb * 0.55, color1.rgb, smoothstep(0.08, 0.3, heat));
    tint = mix(tint, color2.rgb, smoothstep(0.25, 0.62, heat));
    tint = mix(tint, vec3(1.0, 0.97, 0.93), smoothstep(0.62, 1.0, heat));
    // gas coming towards the viewer looks brighter and bluer (relativistic beaming)
    vec2 straight = normalize(hit.gb * 2.0 - 1.0);
    float towards = straight.x * sqrt(0.5 / max(radius - 1.0, 1.0));
    float boost = pow(1.0 / (1.0 - towards * 0.85), 3.0);
    tint = mix(tint, tint * vec3(0.9, 1.0, 1.22), clamp(towards * 1.2, 0.0, 1.0));
    float clumps = smoothstep(0.2, 0.92, fine);
    float density = body * (clumps * clumps * 1.9 + 0.1);
    // matter dropped in with the pointer, drawn into a spiral
    float spot = 0.0;
    if (flare.z > 0.0) {
        float lag = atan(straight.y, straight.x + 0.00001) - atan(flare.y, flare.x) - time * speed * 0.25;
        float apart = radius - (2.1 + flare.z * 10.8);
        float turns = mod(lag + 3.14159, 6.28318) - 3.14159;
        spot = exp(-apart * apart * 1.6) * exp(-turns * turns * 1.4) * (0.5 + fine) * body;
    }
    vec3 light = tint * (density * (0.2 + 2.2 * heat) + spot * 1.8) * boost * param2;
    return vec4(light, clamp(density * 0.9 + spot, 0.0, 0.93)) * present;
}

vec3 stars(vec2 p, float soft, float share) {
    vec3 col = vec3(0.0);
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float cells = 18.0 + fi * 27.0;
        vec2 g = p * cells + fi * 13.0;
        vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id + fi);
        float h = hash21(id + fi * 7.0);
        if (h > 1.0 - share) {
            float size = max((0.018 + 0.07 * pow(fract(h * 31.0), 4.0)) * soft, 0.75 * cells / resolution.y);
            vec3 hue = mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.82, 0.62), fract(h * 23.0));
            float twinkle = 0.9 + 0.1 * sin(time * (1.0 + fract(h * 7.0) * 2.0) + h * 90.0);
            col += hue * exp(-dot(f, f) / (size * size)) * (0.25 + 1.1 * wSq(fract(h * 57.0))) * twinkle;
        }
    }
    return col;
}

// the sky far behind: stars, the band of a galaxy with dark rifts and two faint clouds of gas
vec3 universe(vec2 q) {
    vec3 col = stars(q, 1.0, 0.16);
    float middle = q.y - 0.7 + 0.2 * q.x - (fbm(q * 1.3) - 0.5) * 0.22;
    float band = exp(-middle * middle * 14.0);
    float cloud = fbm(q * 3.4 + 11.0);
    float rift = smoothstep(0.42, 0.7, fbm(q * 6.2 + vec2(fbm(q * 4.0) * 2.0, 3.0)));
    vec3 glow = mix(vec3(0.07, 0.085, 0.16), vec3(0.2, 0.13, 0.09), smoothstep(0.35, 0.75, fbm(q * 1.7 + 29.0)));
    col += glow * band * smoothstep(0.25, 0.8, cloud) * (1.0 - 0.85 * rift * band) * 1.3;
    col += stars(q * 2.4 + 5.0, 1.2, 0.4) * band * (1.0 - 0.8 * rift) * 0.5;
    col += vec3(0.09, 0.02, 0.07) * wSq(smoothstep(0.45, 0.85, fbm(q * 1.15 + 41.0)));
    col += vec3(0.01, 0.05, 0.09) * wSq(smoothstep(0.48, 0.85, fbm(q * 1.4 + 77.0)));
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    // the camera sways a little around the hole
    vec2 sway = vec2(sin(time * 0.043), sin(time * 0.031 + 2.0)) * vec2(0.004, 0.003);
    uv += sway + (mouse - 0.5) * vec2(-0.012, 0.01) * param3;
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));

    // the disk radius and direction under the pointer, where new matter appears
    vec3 under = texture(tex0, coverUv(mouse * resolution)).rgb;
    vec3 flare = vec3(under.gb * 2.0 - 1.0, 0.0);
    if (touch > 0.0 && length(flare.xy) > 0.7)
        flare.z = max(under.r, 0.001) * touch;

    // gravity bends the light from behind: the sky is pushed outwards into rings and arcs
    vec2 d = (uv - 0.5) * vec2(1.7778, 1.0);
    float apart = max(dot(d, d), 0.004);
    vec2 source = d * (1.0 - 0.07 / apart);
    float outside = smoothstep(0.35, 0.75, texture(tex2, uv).b);
    // swings back and forth, so the galaxy stays in view however long it runs
    vec2 slow = vec2(sin(time * 0.007) * 0.22, sin(time * 0.004) * 0.05) - (mouse - 0.5) * 0.02 * param3;
    float stretch = clamp(1.0 + 0.011 / (apart * apart + 0.006), 1.0, 1.7); // images near the ring are magnified
    vec3 col = universe(source + vec2(0.89, 0.5) + slow) * outside * stretch;

    // right at the shadow's rim the stored crossings are finer than a pixel; the ring covers them
    float orbit = (length(d - vec2(-0.007, 0.0)) - 0.1612) * 420.0;
    float rimClear = 1.0 - exp(-orbit * orbit * 0.12);
    vec4 far_ = disk(texture(tex1, uv).rgb, flare) * rimClear;
    col = col * (1.0 - far_.a) + far_.rgb * 0.8;
    // the thin ring of light that orbited the hole before escaping
    col += mix(color2.rgb, vec3(1.0), 0.3) * exp(-orbit * orbit) * 0.5 * param2 * (1.0 - 0.45 * clamp(d.x * 5.0, -1.0, 1.0));
    vec4 near_ = disk(texture(tex0, uv).rgb, flare);
    near_ *= mix(rimClear, 1.0, smoothstep(-0.008, 0.006, d.y) * (1.0 - smoothstep(0.115, 0.14, d.y)));
    col = col * (1.0 - near_.a) + near_.rgb;

    // bloom: the bright inner disk spills light into the space around it
    float halo = exp(-length(d * vec2(0.75, 2.6)) * 3.4);
    float side = 1.0 + 0.4 * clamp(-d.x * 2.5, -1.0, 1.0);
    col += color2.rgb * halo * 0.18 * param2 * (0.4 + 0.6 * outside) * side;
    col += color1.rgb * exp(-length(d * vec2(0.55, 7.0)) * 3.0) * 0.14 * param2 * side;

    // dust drifting past in the foreground gives the distance a measure
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        vec2 g = (d + (mouse - 0.5) * 0.05 * (fi + 1.0) * param3) * (13.0 - fi * 6.0) + vec2(time * (0.09 + 0.11 * fi), -time * 0.025);
        vec2 e = fract(g) - 0.25 - 0.5 * hash22(floor(g) + fi * 19.0);
        float size = 0.018 + 0.05 * fi;
        col += color2.rgb * (1.0 - smoothstep(size * 0.3, size, length(e * vec2(0.6, 1.0)))) * step(0.9, hash21(floor(g) + 3.0 + fi))
               * (0.28 - 0.18 * fi) * (0.3 + halo * 2.0);
    }
    col = col / (1.0 + col * 0.42) * 1.18;
    col += (hash21(fragCoord) - 0.5) / 180.0;
    color = vec4(col, 1.0);
}
