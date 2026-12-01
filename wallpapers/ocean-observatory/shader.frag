// A deep sea observatory (tools/scenes/ocean-observatory.py): whale, sharks, rays and shoals pass
// the great window; light falls from far above and the room's instruments are alive.
layout(binding = 1) uniform sampler2D tex0; // room and sea
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: the room, b: lamps, screens, glowing life
layout(binding = 3) uniform sampler2D tex2; // 6 x 6: shark, whale and ray, 12 moments each, facing left

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// one animal: centre, height of its picture, heading (1 left, -1 right), moment of its stroke
vec4 animal(vec2 p, vec2 at, float size, float heading, float phase, float kind, float tilt) {
    vec2 d = p - at;
    if (abs(d.x) > size * 1.05 || abs(d.y) > size * 0.55)
        return vec4(0.0);
    d = wRot(tilt) * d;
    vec2 s = vec2(d.x * heading / (size * 2.0), d.y / size) + 0.5;
    if (s.x < 0.004 || s.x > 0.996 || s.y < 0.008 || s.y > 0.992)
        return vec4(0.0);
    float frame = fract(phase) * 12.0;
    float a = floor(frame), b = mod(a + 1.0, 12.0), t = frame - a;
    vec2 ca = vec2(mod(a, 6.0), kind * 2.0 + floor(a / 6.0)), cb = vec2(mod(b, 6.0), kind * 2.0 + floor(b / 6.0));
    float bias = -0.4 + clamp(0.16 / size - 0.5, 0.0, 1.5);
    vec4 first = texture(tex2, (ca + s) / 6.0, bias);
    return mix(first, texture(tex2, (cb + s) / 6.0, bias), t);
}

// lays an animal into the sea: far ones sink into the blue, rocks nearer than they are hide them
vec3 place(vec3 col, vec2 p, vec2 at, float size, float heading, float phase, float kind, float tilt, float near_, float depthHere) {
    vec4 f = animal(p, at, size, heading, phase, kind, tilt);
    if (f.a < 0.003)
        return col;
    f *= 1.0 - smoothstep(near_ + 0.02, near_ + 0.07, depthHere);
    float clarity = smoothstep(0.1, 0.8, near_);
    vec3 water = vec3(0.012, 0.1, 0.17) * (1.15 - 0.6 * p.y);
    vec3 lit = f.rgb * (0.75 + 0.6 * (1.0 - at.y));
    vec2 w = p * 26.0 + vec2(vnoise(p * 9.0 + time * 0.3), vnoise(p * 9.0 - time * 0.27)) * 2.0;
    float web = pow(max(1.0 - abs(vnoise(w + time * 0.4) - vnoise(w * 1.3 - time * 0.33)) * 3.0, 0.0), 5.0);
    lit += f.rgb * web * 0.7 * clarity;
    return col * (1.0 - f.a) + mix(water * f.a, lit, 0.16 + 0.72 * clarity);
}

// a shoal of small silver fish turning together
vec3 shoal(vec3 col, vec2 p, vec2 centre, float spread, float size, float seed, float near_, float depthHere) {
    if (abs(p.x - centre.x) > spread * 1.7 || abs(p.y - centre.y) > spread)
        return col;
    float swing_ = cos(time * 0.11 + seed);
    float heading = swing_ > 0.0 ? 1.0 : -1.0;
    for (int i = 0; i < 26; ++i) {
        float fi = float(i);
        vec2 off = vec2(hash11(fi * 3.1 + seed) - 0.5, hash11(fi * 7.7 + seed) - 0.5) * vec2(2.4, 1.1) * spread;
        off += vec2(sin(time * (0.5 + 0.3 * hash11(fi)) + fi), cos(time * (0.4 + 0.3 * hash11(fi + 2.0)) + fi * 1.7)) * spread * 0.1;
        off.x *= 0.35 + 0.65 * abs(swing_);
        vec2 d = p - centre - off;
        d.x *= heading;
        float s = size * (0.75 + 0.5 * hash11(fi * 1.9));
        if (abs(d.x) > s * 1.6 || abs(d.y) > s)
            continue;
        float wiggle = sin(time * 9.0 + fi * 2.0 + d.x / s * 3.0) * 0.16 * smoothstep(-0.2, 1.0, d.x / s);
        d.y += wiggle * s * 0.4;
        float body = wOval(d, vec2(s, s * 0.28));
        float tail = max(abs(d.y) - (d.x - s * 0.8) * 0.55, d.x - s * 1.5);
        tail = max(tail, s * 0.8 - d.x);
        float shape = 1.0 - smoothstep(-0.0008, 0.0012, min(body, tail));
        float shine = smoothstep(s * 0.25, -s * 0.25, d.y);
        float flash = pow(max(sin(time * 1.3 + fi * 5.0 + seed), 0.0), 8.0);
        vec3 tint = mix(vec3(0.02, 0.09, 0.13), vec3(0.2, 0.42, 0.5) + flash * 0.3, shine);
        col = mix(col, tint, shape * 0.85 * (1.0 - smoothstep(near_ + 0.02, near_ + 0.07, depthHere)));
    }
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.007) * (nearness - 0.45) * param4;
    vec3 aux = texture(tex1, uv).rgb;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    float room = smoothstep(0.45, 0.6, aux.g);
    vec3 col = texture(tex0, uv).rgb;
    float depthHere = aux.r;
    if (room < 1.0) {
        vec3 sea = col;
        // slow shafts of light from the surface and their ripples on rocks and sand
        float slant = p.x - p.y * 0.3;
        float shaft = vnoise(vec2(slant * 4.2 + time * 0.03, time * 0.045)) * vnoise(vec2(slant * 11.0 - time * 0.05, 3.0 + time * 0.06));
        sea += vec3(0.04, 0.2, 0.3) * shaft * shaft * (1.0 - smoothstep(0.15, 0.85, uv.y)) * 1.1 * param2;
        vec2 f = vec2(p.x * 8.0, p.y * 15.0) + vec2(vnoise(p * 4.0 + time * 0.1), vnoise(p * 4.0 - time * 0.09)) * 2.4;
        float web = pow(max(1.0 - abs(vnoise(f + time * 0.15) - vnoise(f * 1.3 - time * 0.12)) * 3.0, 0.0), 5.0);
        sea += sea * web * smoothstep(0.5, 0.75, uv.y) * 0.5 * param2;

        float t = time * param1;
        // the whale far out, crossing very slowly
        float way = fract(t / 150.0 + 0.36);
        vec2 at = vec2(mix(2.35, -0.55, way), 0.3 + sin(t * 0.045) * 0.045);
        sea = place(sea, p, at, 0.33, 1.0, t * 0.16, 1.0, sin(t * 0.07) * 0.05, 0.36, depthHere);
        sea = shoal(sea, p, vec2(0.62 + sin(t * 0.031) * 0.34, 0.46 + sin(t * 0.047 + 1.0) * 0.08), 0.12, 0.008, 3.0, 0.5, depthHere);
        // sharks patrol in both directions at different distances
        float w2 = fract(t / 68.0 + 0.1);
        sea = place(sea, p, vec2(mix(-0.4, 2.2, w2), 0.52 + sin(w2 * 9.0) * 0.05), 0.15, -1.0, t * 0.55, 0.0, -sin(w2 * 9.0) * 0.07, 0.52, depthHere);
        float w3 = fract(t / 47.0 + 0.62);
        sea = place(sea, p, vec2(mix(2.3, -0.5, w3), 0.25 + sin(w3 * 7.0 + 2.0) * 0.07), 0.235, 1.0, t * 0.48, 0.0, sin(w3 * 7.0 + 2.0) * 0.1, 0.72, depthHere);
        // a ray glides low over the ground
        float w4 = fract(t / 83.0 + 0.8);
        sea = place(sea, p, vec2(mix(-0.35, 2.15, w4), 0.57 + sin(w4 * 11.0) * 0.035), 0.19, -1.0, t * 0.3, 2.0, sin(w4 * 11.0 + 1.5) * 0.06, 0.66, depthHere);
        sea = shoal(sea, p, vec2(1.3 + sin(t * 0.039 + 2.0) * 0.3, 0.3 + sin(t * 0.053) * 0.07), 0.1, 0.012, 11.0, 0.72, depthHere);
        // glowing life on the sea floor breathes
        float glow = smoothstep(0.5, 1.0, aux.b);
        sea *= 1.0 + glow * 0.35 * sin(time * 0.9 + vnoise(p * 8.0) * 9.0);
        // marine snow in three depths
        for (int i = 0; i < 3; ++i) {
            float fi = float(i);
            vec2 g = (p + (mouse - 0.5) * 0.01 * fi) * (52.0 - fi * 17.0) + vec2(time * (0.04 + fi * 0.025), -time * (0.06 + fi * 0.04));
            g.x += sin(g.y * 0.6 + time * 0.18 + fi) * 0.4;
            vec2 id = floor(g), e = fract(g) - 0.25 - 0.5 * hash22(id + fi * 13.0);
            float size = 0.03 + fi * 0.03;
            sea += vec3(0.35, 0.62, 0.75) * (1.0 - smoothstep(size * 0.3, size, length(e))) * step(0.88, hash21(id + 4.0)) * (0.2 - fi * 0.045) * param3;
        }
        // bubbles rising from a vent
        for (int i = 0; i < 16; ++i) {
            float fi = float(i);
            float a = fract(time * (0.07 + 0.03 * hash11(fi)) + hash11(fi * 3.0));
            vec2 b = vec2(0.47 + sin(a * 17.0 + fi) * 0.012 * (0.3 + a) + (hash11(fi * 9.0) - 0.5) * 0.03, 0.66 - a * 0.62);
            float r = (0.002 + 0.0035 * hash11(fi * 5.0)) * (0.5 + a);
            float d = length(p - b) / r;
            sea += vec3(0.3, 0.6, 0.72) * smoothstep(0.45, 0.95, d) * (1.0 - smoothstep(0.95, 1.25, d)) * 0.55 * (1.0 - a);
        }
        // the thick glass catches a faint reflection
        sea += vec3(0.018, 0.026, 0.032) * exp(-wSq((p.x - p.y * 0.55 - 0.42) * 7.0));
        sea += vec3(0.012, 0.018, 0.024) * exp(-wSq((p.x - p.y * 0.55 - 0.62) * 17.0));
        col = mix(sea, col, room);
    }
    if (room > 0.0) {
        // the water's light plays over the room, instruments blink and screens scan
        vec2 f = p * vec2(5.0, 8.0) + vec2(vnoise(p * 3.0 + time * 0.12), vnoise(p * 3.0 - time * 0.1)) * 2.5;
        float web = pow(max(1.0 - abs(vnoise(f + time * 0.2) - vnoise(f * 1.3 - time * 0.16)) * 3.0, 0.0), 4.0);
        col += col * vec3(0.25, 0.75, 1.0) * web * 0.22 * room * smoothstep(0.55, 0.8, uv.y) * param2;
        float lamp = smoothstep(0.5, 1.0, aux.b) * room;
        float cell = hash21(floor(p * vec2(34.0, 40.0)));
        float blink = cell > 0.62 ? smoothstep(0.35, 0.65, abs(fract(time * (0.1 + cell * 0.4) + cell * 17.0) - 0.5) * 2.0) : 1.0;
        float small = smoothstep(0.1, 0.3, dot(col - texture(tex0, uv, 3.5).rgb, vec3(0.333)));
        col *= 1.0 - lamp * small * (1.0 - blink) * 0.6;
        float sweep = exp(-wSq((fract(uv.x * 3.0 - time * 0.12) - 0.5) * 8.0));
        col *= 1.0 + lamp * (1.0 - small) * (sweep * 0.25 + 0.04 * sin(time * 3.0 + uv.y * 700.0));
    }
    col += (hash21(fragCoord) - 0.5) / 220.0;
    fragColor = vec4(col, 1.0);
}
