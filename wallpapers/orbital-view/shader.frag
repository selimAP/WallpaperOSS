// The Earth seen from a space station: a lit globe with weather, atmosphere, sunrise and night,
// and the station's solar arrays in front (tools/scenes/orbit.py).
layout(binding = 1) uniform sampler2D tex0; // ground, repeating
layout(binding = 2) uniform sampler2D tex1; // r: clouds, g: sea, b: town lights
layout(binding = 3) uniform sampler2D tex2; // station

const float HEIGHT = 0.065; // of the orbit, in Earth radii
const float PERIOD = 1.4;   // radians of ground covered by one copy of the maps

// map position of a point on the globe; the ground passes underneath as the station flies
vec2 place(vec3 n, float turn) {
    return vec2(asin(clamp(n.x, -1.0, 1.0)), atan(n.z, n.y) + turn) / PERIOD + vec2(0.37, 0.0);
}

// first hit of a sphere, negative if the ray passes by
float globe(vec3 from, vec3 d, float radius) {
    float b = dot(from, d), c = dot(from, from) - radius * radius;
    float disc = b * b - c;
    return disc > 0.0 ? -b - sqrt(disc) : -1.0;
}

// the sharpest level is read everywhere: the maps repeat, and automatic levels would draw a seam
vec3 map0(vec2 uv) { return texture(tex0, fract(uv), -16.0).rgb; }
vec3 map1(vec2 uv) { return texture(tex1, fract(uv), -16.0).rgb; }

vec3 skyStars(vec2 p) {
    vec2 g = p * 95.0;
    vec2 e = fract(g) - 0.25 - 0.5 * hash22(floor(g));
    float h = hash21(floor(g) + 7.0);
    float size = 95.0 / resolution.y;
    return vec3(0.8, 0.86, 1.0) * exp(-dot(e, e) / (size * size)) * step(0.82, h) * (0.15 + wSq(fract(h * 31.0)) * 0.75);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 look = (mouse - 0.5) * param3;
    vec2 p = (fragCoord - 0.5 * resolution) / resolution.y;
    vec2 q = wRot(0.055 + sin(time * 0.021) * 0.008) * (p + look * vec2(0.03, 0.02));
    float pitch = 0.561 + sin(time * 0.017) * 0.006;
    vec3 forward = vec3(0.0, -sin(pitch), cos(pitch)), up = vec3(0.0, cos(pitch), sin(pitch));
    vec3 d = normalize(forward * 0.8 + vec3(q.x, 0.0, 0.0) + up * q.y);
    vec3 eye = vec3(0.0, 1.0 + HEIGHT, 0.0);
    // the sun climbs and sinks: day, evening, night and morning again within about ten minutes
    float elevation = 0.52 + 0.76 * cos(time * 0.01 * param1);
    vec3 sun = normalize(vec3(-0.5, sin(elevation), cos(elevation) * 0.85));
    float turn = time * 0.0014;

    vec3 col;
    float t = globe(eye, d, 1.0);
    // how close the ray comes to the ground, for the band of air above the horizon
    float closest = -dot(eye, d);
    vec3 tangent = normalize(eye + d * closest);
    float above = length(eye + d * closest) - 1.0;
    if (t > 0.0) {
        vec3 n = eye + d * t;
        float facing = clamp(dot(-d, n), 0.0, 1.0);
        float daylight = smoothstep(-0.08, 0.32, dot(n, sun));
        float lit = max(dot(n, sun), 0.0);
        vec2 uv = place(n, turn);
        vec3 surface = map1(uv);
        // clouds float a little above the ground and therefore move against it
        float tc = globe(eye, d, 1.0022);
        vec3 nc = normalize(eye + d * tc);
        vec2 cuv = place(nc, turn);
        float cloud = map1(cuv).r;
        // finer structure only where the ground is close enough to show it
        float near_ = smoothstep(0.15, 0.7, facing);
        float detail = 0.5 + (vnoise(cuv * 1700.0) * 0.7 + vnoise(cuv * 4100.0) * 0.3 - 0.5) * near_;
        // a few samples around soften the hard steps in the cloud map
        vec2 soft = vec2(0.00045, 0.0003);
        cloud = cloud * 0.5 + 0.125 * (map1(cuv + soft).r + map1(cuv - soft).r + map1(cuv + soft.yx * vec2(-1.0, 1.0)).r
                                       + map1(cuv - soft.yx * vec2(-1.0, 1.0)).r);
        cloud = clamp(cloud * (0.9 + 0.2 * detail), 0.0, 1.0);
        vec3 toSun = normalize(sun - n * dot(sun, n) + 0.00001);
        float shade = map1(place(normalize(n + toSun * 0.0045), turn)).r;
        // relief inside the clouds: brighter on the side facing the sun
        float bulge = cloud - map1(place(normalize(nc + toSun * 0.0016), turn)).r;

        vec3 sunlight = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.97, 0.93), smoothstep(0.02, 0.42, dot(n, sun)));
        vec3 ground = map0(uv) * (0.12 + 1.35 * lit) * sunlight * (1.0 - 0.55 * shade);
        ground *= 0.9 + 0.2 * detail;
        vec3 mirrored = reflect(d, n);
        float glint = max(dot(mirrored, sun), 0.0);
        float ripple = 0.65 + 0.7 * vnoise(uv * 900.0 + vec2(time * 0.05, 0.0));
        ground += sunlight * surface.g * (pow(glint, 90.0) * 0.75 * ripple + pow(glint, 12.0) * 0.16) * (1.0 - shade) * daylight;
        vec3 white = sunlight * (0.1 + 0.95 * lit) + vec3(0.025, 0.04, 0.075);
        white *= 0.86 + clamp(bulge * 1.2, -0.28, 0.2) + 0.1 * detail;
        col = mix(ground * daylight, white * daylight, cloud * 0.97);
        // night: towns under thin cloud, and cloud tops faintly lit by the moon
        float night = 1.0 - smoothstep(-0.12, 0.1, dot(n, sun));
        float towns = surface.b * (0.75 + 0.5 * vnoise(uv * 1600.0));
        col += (vec3(1.0, 0.62, 0.24) * towns * (1.1 - cloud * 0.85) + vec3(0.8, 0.72, 0.55) * towns * towns * 0.7) * night * param2;
        col += (vec3(0.01, 0.019, 0.038) + vec3(0.042, 0.062, 0.105) * cloud) * night; // moonlight
        // air: the farther towards the horizon, the bluer and brighter
        float air = exp(-facing * 6.5);
        vec3 sky = mix(vec3(0.004, 0.008, 0.022), vec3(0.3, 0.52, 0.86), daylight);
        sky += vec3(0.8, 0.28, 0.06) * exp(-wSq(dot(n, sun) * 7.0)) * 0.55;
        col = mix(col, sky, clamp(air * 0.95 + 0.045 * daylight, 0.0, 0.95));
        col += vec3(0.5, 0.7, 1.0) * exp(-facing * 38.0) * 0.4 * daylight;
    } else {
        float daylight = smoothstep(-0.2, 0.3, dot(tangent, sun));
        col = skyStars(p + look * 0.01) * smoothstep(0.004, 0.035, above) * (1.0 - 0.6 * daylight);
        float low = exp(-max(above, 0.0) / 0.0045), high = exp(-max(above, 0.0) / 0.015);
        vec3 blue = vec3(0.55, 0.76, 1.0) * low * 0.85 + vec3(0.06, 0.2, 0.62) * high * 0.65;
        col += blue * (0.03 + daylight);
        float dusk = exp(-wSq(dot(tangent, sun) * 6.5));
        col += (vec3(1.0, 0.4, 0.08) * low + vec3(0.5, 0.08, 0.03) * high * 0.6) * dusk * 0.8;
        // the thin green airglow of the night side
        col += vec3(0.1, 0.35, 0.16) * exp(-wSq((above - 0.0125) / 0.0022)) * (1.0 - daylight) * 0.35;
    }
    col = col / (1.0 + col * 0.22) * 1.13;

    // the station, swaying hardly noticeably; at night only the Earth's glow reaches it
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    vec2 s = (fragCoord / resolution - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.975 + 0.5;
    s.x += max(0.0, 1.0 - ratio) * 0.2; // narrow screens still see it
    s += vec2(sin(time * 0.083), sin(time * 0.061 + 1.0)) * 0.0022 - look * vec2(-0.012, 0.009);
    vec4 craft = texture(tex2, vec2(s.x, 1.0 - s.y));
    float shine = smoothstep(-0.12, 0.3, sin(elevation));
    vec3 hull = craft.rgb * mix(vec3(0.09, 0.12, 0.2), vec3(1.0), shine);
    hull += craft.rgb * vec3(0.5, 0.2, 0.05) * exp(-wSq(sin(elevation) * 5.0));
    col = col * (1.0 - craft.a) + hull;
    // position lamps
    vec2 a = (s - vec2(0.905, 0.682)) * vec2(1.7778, 1.0);
    vec2 b = (s - vec2(0.765, 0.075)) * vec2(1.7778, 1.0);
    col += vec3(1.0, 0.18, 0.1) * exp(-dot(a, a) * 90000.0) * step(0.9, fract(time * 0.5)) * 1.3;
    col += vec3(0.3, 1.0, 0.45) * exp(-dot(b, b) * 90000.0) * (0.55 + 0.45 * (1.0 - shine));
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
