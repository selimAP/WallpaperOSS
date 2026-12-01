// Rendered headland (tools/scenes/lighthouse.py) with a turning beam, living sea and gulls.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: lamps and windows, b: sea
layout(binding = 3) uniform sampler2D tex2; // top: a sailing ship, bottom row: 8 pictures of a gull

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

const vec2 LAMP = vec2(1.1703, 0.1664); // square pixel coordinates
const float HORIZON = 0.7156;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.008, 0.005) * (nearness - 0.2);
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float sea = smoothstep(0.5, 1.0, aux.b);

    // swell rolling in
    float below = max(uv.y - HORIZON, 0.003);
    vec2 w = vec2((uv.x - 0.5) / below * 1.3, 0.75 / below);
    float a = vnoise(w * vec2(1.0, 1.7) + vec2(time * 0.35, -time * 0.8));
    float b = vnoise(w * vec2(2.8, 4.2) - vec2(time * 0.5, time * 1.25));
    vec2 bend = vec2((b - 0.5) * 0.005, (a + b - 1.0) * 0.006) * min(below * 7.0, 1.0) * param2;
    float md = length((p - m) * vec2(1.0, 2.6));
    bend.y += sin(md * 85.0 - time * 7.0) * exp(-md * 8.0) * smoothstep(0.0, 0.03, md) * touch * 0.008;
    vec2 q = uv;
    if (sea > 0.0 && texture(tex1, uv + bend).b > 0.5)
        q = uv + bend;
    float sky = (1.0 - step(0.002, aux.r)) * (1.0 - sea);
    // thin clouds sliding past
    vec3 col = texture(tex0, q).rgb;
    if (sky > 0.0) {
        float cloud = fbm(vec2(p.x * 1.7 - time * 0.014, p.y * 6.5 + fbm(p * 2.3 + time * 0.006) * 1.4));
        vec3 tone = col * vec3(1.35, 1.2, 1.12) + vec3(0.03, 0.025, 0.035);
        col = mix(col, tone, smoothstep(0.45, 0.85, cloud) * 0.75 * sky);
    }
    col *= 1.0 + sea * (a - 0.5) * 0.2 * min(below * 8.0, 1.0) * param2;
    // surf breaking white against the rocks
    vec3 side = texture(tex1, uv + vec2(0.012, -0.004)).rgb, above = texture(tex1, uv + vec2(0.0, -0.028)).rgb;
    float land = max(step(0.01, side.r) * (1.0 - side.b), step(0.01, above.r) * (1.0 - above.b));
    float shore = sea * land * smoothstep(HORIZON + 0.05, HORIZON + 0.12, uv.y);
    float foam = fbm(vec2(p.x * 55.0 - time * 0.5, p.y * 120.0 + sin(time * 0.8 + p.x * 20.0) * 2.0));
    col = mix(col, vec3(0.5, 0.58, 0.72), shore * smoothstep(0.48, 0.8, foam) * (0.5 + 0.5 * sin(time * 0.9 + p.x * 13.0)) * 0.55 * param2);

    // the beam turns once in a while; the pointer can aim it
    float turn = time * 0.55;
    float flicker = 0.97 + 0.06 * vnoise(vec2(time * 9.0, 2.0));
    vec2 rel = p - LAMP;
    for (int i = 0; i < 2; ++i) {
        float angle = turn + float(i) * 3.14159;
        vec2 dir = normalize(vec2(cos(angle), 0.06 + 0.1 * sin(angle)));
        float side = abs(cos(angle));
        float toward = sin(angle); // positive while it sweeps past the viewer
        float strength = 1.0;
        if (touch > 0.0) {
            vec2 aim = m - LAMP;
            dir = normalize(mix(dir, normalize((i == 0 ? aim : -aim) + 0.00001), touch));
            side = mix(side, 0.9, touch);
            strength = i == 0 ? 1.0 : 1.0 - touch * 0.75;
        }
        float along = dot(rel, dir), across = abs(dot(rel, vec2(-dir.y, dir.x)));
        float width = 0.008 + max(along, 0.0) * (0.045 + 0.09 * max(toward, 0.0));
        float cone = exp(-wSq(across / width) * 1.6) * step(0.0, along) * exp(-along * (0.9 + 2.6 * (1.0 - side)));
        float dust = 0.75 + 0.5 * vnoise(vec2(along * 9.0 - time * 0.3, across / width * 2.0));
        col += vec3(1.0, 0.84, 0.55) * cone * dust * (0.1 + 0.28 * side) * strength * param1 * flicker;
    }
    // blinding flash when the light looks straight at us
    float facing = pow(max(sin(turn), 0.0), 30.0) + pow(max(-sin(turn), 0.0), 30.0);
    facing *= 1.0 - touch * 0.8;
    float r2 = dot(rel, rel);
    col += vec3(1.0, 0.88, 0.62) * (exp(-r2 * 2600.0) * (0.35 + facing * 1.6) + exp(-r2 * 90.0) * (0.06 + facing * 0.45)
            + exp(-abs(rel.y) * 240.0) * exp(-abs(rel.x) * 7.0) * facing * 0.6) * param1 * flicker;
    // its light dancing on the water
    float path = exp(-wSq((p.x - LAMP.x + 0.25 * cos(turn)) * 2.4));
    col += vec3(1.0, 0.75, 0.42) * sea * path * smoothstep(0.55, 0.85, a * 0.5 + b * 0.55) * (0.06 + facing * 0.5) * param1;
    col *= 1.0 + aux.g * (vnoise(vec2(floor(uv.x * 40.0), time * 2.0)) - 0.5) * 0.12;

    // a ship under sail passes along the horizon and disappears behind the headland
    float open_ = max(sea, sky);
    float voyage = fract(time / 300.0 + 0.16);
    float bob = sin(time * 0.7) * 0.0012;
    vec2 hull = vec2(mix(-0.12, 0.85, voyage) * 1.7778, HORIZON + 0.028 + bob);
    float tall = 0.15;
    vec2 s = (wRot(sin(time * 0.53) * 0.012) * (p - hull)) / tall + vec2(0.5, 0.86);
    if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) {
        vec4 vessel = texture(tex2, vec2(clamp(s.x, 0.004, 0.996) * 0.5, clamp(s.y, 0.004, 0.996) * 768.0 / 896.0));
        vessel *= open_ * (1.0 - smoothstep(0.855, 0.875, s.y));
        // evening haze lies over it
        col = col * (1.0 - vessel.a) + mix(vessel.rgb, vec3(0.09, 0.13, 0.23) * vessel.a, 0.45);
    }
    // and its broken mirror image
    vec2 m_ = vec2(s.x + (vnoise(vec2(p.y * 260.0 - time * 2.0, p.x * 30.0)) - 0.5) * 0.05, 1.72 - s.y);
    if (s.y > 0.865 && s.y < 1.4 && m_.x > 0.0 && m_.x < 1.0 && m_.y > 0.0) {
        float a = texture(tex2, vec2(clamp(m_.x, 0.004, 0.996) * 0.5, clamp(m_.y, 0.004, 0.996) * 768.0 / 896.0)).a;
        col = mix(col, col * 0.55, a * sea * (1.0 - smoothstep(0.9, 1.35, s.y)));
    }
    // gulls glide in their direction of flight, beating their wings now and then
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float t = fract(time / (52.0 + fi * 9.0) + fi * 0.37);
        vec2 at = vec2((t * 1.3 - 0.15) * 1.7778, 0.3 + 0.08 * fi + sin(t * 11.0 + fi) * 0.025);
        float size = 0.032 - fi * 0.005;
        float beating = smoothstep(0.35, 0.65, vnoise(vec2(time * 0.35 + fi * 7.0, 1.0)));
        float frame = beating > 0.5 ? floor(fract(time * (1.15 + 0.1 * fi) + fi * 0.31) * 8.0) : 0.0;
        vec2 g = (p - at) / vec2(size * 1.5, size) + 0.5;
        if (g.x < 0.0 || g.x > 1.0 || g.y < 0.0 || g.y > 1.0)
            continue;
        vec4 gull = texture(tex2, vec2((frame + clamp(g.x, 0.01, 0.99)) / 8.0, (768.0 + clamp(g.y, 0.01, 0.99) * 128.0) / 896.0));
        float seen = gull.a * sky * 0.92;
        col = col * (1.0 - seen) + gull.rgb * sky * 0.6;
    }
    fragColor = vec4(col, 1.0);
}
