// The view from a star ship's flight deck (tools/scenes/interstellar.py): a living world far
// larger than the window, its moons, a faint ring of dust and the ship's own lights.
layout(binding = 1) uniform sampler2D tex0; // ground, repeating
layout(binding = 2) uniform sampler2D tex1; // r: clouds, g: sea, b: city lights; repeating
layout(binding = 3) uniform sampler2D tex2; // flight deck

const vec3 CENTRE = vec3(0.92, -0.22, 3.1); // of the planet, as seen from the ship at the origin
const float RADIUS = 1.22;

float globe(vec3 d, vec3 c, float radius) {
    float b = dot(c, d), disc = b * b - dot(c, c) + radius * radius;
    return disc > 0.0 ? b - sqrt(disc) : -1.0;
}

// longitude and latitude on the turning world, in map copies
vec2 place(vec3 n, float turn) {
    vec3 q = n;
    q.xy = wRot(0.38) * q.xy;
    q.yz = wRot(-0.22) * q.yz;
    float lon = atan(q.x, -q.z) + turn;
    return vec2(lon / 6.28318 * 3.0, asin(clamp(q.y, -1.0, 1.0)) / 3.14159 * 1.7 + 0.31);
}

// the sharpest level everywhere: the maps repeat, and automatic levels would draw a seam
vec3 map0(vec2 uv) { return texture(tex0, fract(uv), -16.0).rgb; }
vec3 map1(vec2 uv) { return texture(tex1, fract(uv), -16.0).rgb; }

vec3 stars(vec2 p) {
    vec3 col = vec3(0.0);
    for (int i = 0; i < 2; ++i) {
        float cells = i == 0 ? 120.0 : 42.0;
        vec2 g = p * cells + float(i) * 7.0;
        vec2 e = fract(g) - 0.25 - 0.5 * hash22(floor(g));
        float h = hash21(floor(g) + 3.0 + float(i));
        float size = max(0.045 + 0.03 * float(i), 0.7 * cells / resolution.y);
        vec3 hue = mix(vec3(0.65, 0.76, 1.0), vec3(1.0, 0.84, 0.64), fract(h * 23.0));
        col += hue * exp(-dot(e, e) / (size * size)) * step(0.8, h) * (0.12 + wSq(fract(h * 31.0)) * 0.9);
    }
    return col;
}

// the starry band behind everything, with clouds of dust and gas
vec3 sky(vec2 p) {
    vec3 col = stars(p);
    float middle = p.y - 0.22 - 0.42 * p.x - (fbm(p * 1.6) - 0.5) * 0.3;
    float band = exp(-middle * middle * 17.0);
    float cloud = fbm(p * 3.2 + 7.0), rift = smoothstep(0.42, 0.72, fbm(p * 6.5 + fbm(p * 4.0) * 2.0));
    col += mix(vec3(0.07, 0.07, 0.15), vec3(0.22, 0.13, 0.08), smoothstep(0.35, 0.75, fbm(p * 1.8 + 21.0))) * band
           * smoothstep(0.25, 0.8, cloud) * (1.0 - 0.8 * rift) * 0.9;
    col += stars(p * 2.2 + 9.0) * band * (1.0 - rift) * 0.5;
    col += vec3(0.075, 0.015, 0.065) * wSq(smoothstep(0.45, 0.9, fbm(p * 1.1 + 33.0)));
    col += vec3(0.006, 0.04, 0.075) * wSq(smoothstep(0.48, 0.9, fbm(p * 1.35 + 61.0)));
    return col;
}

vec3 moon(vec3 col, vec3 d, vec3 at, float radius, vec3 tone, vec3 sun) {
    float t = globe(d, at, radius);
    if (t <= 0.0)
        return col;
    vec3 n = normalize(d * t - at);
    vec2 s = vec2(atan(n.x, -n.z), n.y * 2.0);
    float rough = fbm(s * 3.0) * 0.65 + fbm(s * 11.0) * 0.35;
    float craters = smoothstep(0.55, 0.75, vnoise(s * 7.0 + 4.0));
    vec3 rock = tone * (0.35 + 0.95 * rough - 0.22 * craters);
    float lit = max(dot(n, sun), 0.0);
    float edge = smoothstep(0.0, 0.18, dot(n, -d));
    return mix(col, rock * (lit * 1.1 + 0.012), edge);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 look = (mouse - 0.5) * param3;
    vec2 p = (fragCoord - 0.5 * resolution) / resolution.y;
    // the ship drifts and rolls a little
    vec2 q = wRot(sin(time * 0.017) * 0.012) * (p + look * vec2(0.025, 0.016)) + vec2(sin(time * 0.023), sin(time * 0.031)) * 0.004;
    vec3 d = normalize(vec3(q, 1.35));
    vec3 sun = normalize(vec3(-0.72, 0.38, -0.42));
    float turn = time * 0.0035 * param1;

    vec3 col = sky(q * 0.9 + vec2(time * 0.0006, 0.0));
    col = moon(col, d, vec3(-1.85, 0.95, 6.0), 0.2, vec3(0.5, 0.46, 0.42), sun);
    col = moon(col, d, vec3(-0.55, -0.12, 9.0), 0.09, vec3(0.55, 0.35, 0.25), sun);

    float along = dot(CENTRE, d);
    float miss = length(d * along - CENTRE) - RADIUS;
    float t = globe(d, CENTRE, RADIUS);
    if (t > 0.0) {
        vec3 n = normalize(d * t - CENTRE);
        float facing = clamp(dot(-d, n), 0.0, 1.0);
        float light_ = dot(n, sun);
        float day = smoothstep(-0.12, 0.28, light_);
        vec2 uv = place(n, turn);
        vec3 surface = map1(uv);
        vec3 high = normalize(d * globe(d, CENTRE, RADIUS * 1.006) - CENTRE);
        vec2 cuv = place(high, turn * 1.35);
        float near_ = smoothstep(0.15, 0.7, facing);
        float detail = 0.5 + (vnoise(cuv * 1500.0) * 0.65 + vnoise(cuv * 3800.0) * 0.35 - 0.5) * near_;
        vec2 soft = vec2(0.0011, 0.0008);
        float cloud = map1(cuv).r * 0.36 + 0.16 * (map1(cuv + soft).r + map1(cuv - soft).r
                      + map1(cuv + vec2(-soft.x, soft.y)).r + map1(cuv - vec2(-soft.x, soft.y)).r);
        cloud = clamp(cloud * (0.94 + 0.12 * detail), 0.0, 1.0);
        vec3 toSun = normalize(sun - n * light_ + 0.00001);
        float shade = map1(place(normalize(n + toSun * 0.012), turn * 1.35)).r;
        float bulge = cloud - map1(place(normalize(high + toSun * 0.004), turn * 1.35)).r;
        vec3 sunlight = mix(vec3(1.0, 0.4, 0.14), vec3(1.0, 0.96, 0.92), smoothstep(0.02, 0.45, light_));
        float lit = max(light_, 0.0);
        vec3 ground = map0(uv) * (0.06 + 1.45 * lit) * sunlight * (1.0 - 0.55 * shade);
        float glint = max(dot(reflect(d, n), sun), 0.0);
        ground += sunlight * surface.g * (pow(glint, 60.0) * 0.7 + pow(glint, 10.0) * 0.12) * (1.0 - shade);
        vec3 white = sunlight * (0.08 + 1.0 * lit) * (0.86 + clamp(bulge * 1.3, -0.3, 0.2) + 0.1 * detail);
        vec3 world = mix(ground, white, cloud * 0.97) * day;
        float night = 1.0 - smoothstep(-0.16, 0.08, light_);
        float city = surface.b * (0.75 + 0.5 * vnoise(uv * 1400.0));
        world += (vec3(1.0, 0.62, 0.24) * city * (1.0 - cloud * 0.85) + vec3(0.8, 0.72, 0.55) * city * city * 0.6) * night * param2;
        world += vec3(0.006, 0.012, 0.025) * (0.5 + 2.0 * cloud) * night;
        // the air thickens towards the limb
        float air = pow(1.0 - facing, 3.0);
        vec3 tint = mix(vec3(0.9, 0.35, 0.12), vec3(0.28, 0.56, 1.0), smoothstep(0.0, 0.35, light_));
        world = mix(world, tint * day * 0.95, clamp(air * 0.85 + 0.03, 0.0, 0.95) * smoothstep(-0.25, 0.15, light_));
        col = mix(col, world, smoothstep(0.0, 0.0025, -miss));
    }
    // the thin glowing shell of air around the world
    vec3 limb = normalize(d * along - CENTRE);
    float lit = smoothstep(-0.3, 0.35, dot(limb, sun));
    if (miss > -0.004) {
        float glow = exp(-max(miss, 0.0) / 0.012) * 0.8 + exp(-max(miss, 0.0) / 0.055) * 0.28;
        vec3 tint = mix(vec3(1.0, 0.42, 0.16), vec3(0.3, 0.6, 1.0), smoothstep(-0.05, 0.4, dot(limb, sun)));
        col += tint * glow * lit * smoothstep(-0.004, 0.003, miss);
    }
    // a far convoy crossing, tiny against the planet: it gives the world its size
    float way = fract(time / 90.0 + 0.2);
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        vec2 at = vec2(mix(-0.62, 0.42, way) - fi * 0.022, 0.2 - way * 0.1 + fi * 0.008 * (fi - 1.0));
        vec2 e = p - at;
        col = mix(col, vec3(0.02, 0.025, 0.035), (1.0 - smoothstep(0.7, 1.2, length(e * vec2(260.0, 900.0)))) );
        col += vec3(0.5, 0.75, 1.0) * exp(-dot(e + vec2(0.005, -0.001), e + vec2(0.005, -0.001)) * 900000.0) * 0.8;
        col += vec3(1.0, 0.2, 0.1) * exp(-dot(e, e) * 1500000.0) * step(0.86, fract(time * 0.8 + fi * 0.37));
    }
    // the near sun just outside the window lights dust on the glass
    col += vec3(1.0, 0.75, 0.5) * exp(-length(p - vec2(-1.05, 0.52)) * 4.2) * 0.12;
    col = col / (1.0 + col * 0.2) * 1.12;

    // the flight deck, with instruments alive
    vec2 s = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    s = (s - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.99 + 0.5 - look * vec2(0.006, -0.004);
    vec2 tuv = vec2(s.x, 1.0 - s.y);
    vec4 deck = texture(tex2, tuv);
    vec3 own = deck.rgb;
    // light of the planet falling into the cabin
    own *= 1.0 + vec3(0.12, 0.2, 0.34) * smoothstep(0.35, 0.9, tuv.y);
    // only small bright points are lamps; broad bright areas are screens and metal
    vec3 blurred = texture(tex2, tuv, 3.0).rgb;
    float point = smoothstep(0.22, 0.5, dot(own - blurred, vec3(0.34, 0.45, 0.21))) * step(0.885, tuv.y);
    float cell = hash21(floor(tuv * vec2(38.0, 22.0)));
    float blink = cell > 0.55 ? smoothstep(0.4, 0.6, abs(fract(time * (0.1 + cell * 0.35) + cell * 13.0) - 0.5) * 2.0) : 1.0;
    own *= 1.0 - point * (1.0 - blink) * 0.8;
    // a quiet scan runs across the displays
    float screen_ = smoothstep(0.08, 0.2, own.b - own.r) * smoothstep(0.76, 0.79, tuv.y) * (1.0 - smoothstep(0.9, 0.93, tuv.y));
    float sweep = exp(-wSq((fract(tuv.x * 1.4 - time * 0.11) - 0.5) * 9.0));
    own *= 1.0 + screen_ * (sweep * 0.3 + 0.04 * sin(time * 2.3 + tuv.y * 90.0));
    col = col * (1.0 - deck.a) + own;
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
