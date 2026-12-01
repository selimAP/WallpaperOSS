// A sound sculpture: rings of light bars standing over a mirror floor, orbiting sparks, waveform halo.
float smoothBand(float x) {
    x = clamp(x, 0.0, 1.0) * 15.0;
    int i = int(floor(x));
    return mix(audioBand(i), audioBand(i + 1), smoothstep(0.0, 1.0, fract(x)));
}

vec3 sculpture(vec2 uv, float bass, vec2 look) {
    float radius = 0.17 + bass * 0.04 * param1;
    float d = length(uv);
    float angle = atan(uv.x, uv.y + 0.00001);
    vec3 col = vec3(0.0);
    // three rings of bars, the outer ones fainter and turning
    for (int ring = 0; ring < 3; ++ring) {
        float k = float(ring);
        float bars = 96.0 - k * 24.0;
        float turn = angle + time * 0.05 * (k - 1.0) * 1.7;
        float slot = (turn / 6.2831853 + 0.5) * bars;
        float side = abs(fract((floor(slot) + 0.5) / bars) * 2.0 - 1.0);
        float level = smoothBand(fract(side + k * 0.13)) * param1;
        float inner = radius + 0.016 + k * 0.022;
        float len = 0.006 + 0.004 * sin(time * 1.6 + floor(slot) * 0.35) + level * (0.2 - k * 0.04);
        vec3 tint = mix(color1.rgb, color2.rgb, clamp(side + k * 0.25 - 0.2, 0.0, 1.0));
        float gap = abs(fract(slot) - 0.5);
        float wide = smoothstep(0.34 - k * 0.07, 0.22 - k * 0.07, gap);
        float body = wide * smoothstep(inner - wPx, inner, d) * smoothstep(inner + len + wPx, inner + len - wPx, d);
        float weight = 1.0 - k * 0.3;
        col += tint * body * (0.75 + 0.8 * (d - inner) / 0.2) * weight;
        col += mix(tint, vec3(1.0), 0.65) * wide * exp(-wSq((d - inner - len - 0.008) * 380.0)) * (0.35 + level) * weight;
        col += tint * exp(-max(d - inner - len, 0.0) * 30.0) * exp(-gap * gap * 14.0) * step(inner, d) * level * 0.28 * weight;
    }
    // a waveform wrapped around the core
    float wave = 0.0;
    for (int i = 0; i < 4; ++i) {
        float k = float(i);
        float level = (audioBand(i * 4) + audioBand(i * 4 + 2)) * 0.5 * param1;
        float shape = radius - 0.012 - k * 0.012 + sin(angle * (4.0 + k * 3.0) + time * (1.2 + k * 0.6) * (mod(k, 2.0) * 2.0 - 1.0)) * level * 0.022 * sin(angle * 0.5 + 1.5708);
        float line = exp(-abs(d - shape) * 420.0) + 0.2 * exp(-abs(d - shape) * 60.0);
        col += mix(color1.rgb, color2.rgb, k / 3.0) * line * (0.28 + level * 0.9) * (1.0 - k * 0.12);
    }
    // glass core
    float core = radius - 0.062;
    if (d < core) {
        vec2 s = uv / core;
        float z = sqrt(max(1.0 - dot(s, s), 0.0));
        float swirl = fbm(s / (0.6 + z * 0.7) * 2.6 + vec2(time * 0.2, -time * 0.13) + look * 2.0);
        float veins = pow(max(1.0 - abs(fbm(s * 4.0 + swirl * 2.0 - time * 0.3) * 2.0 - 1.0), 0.0), 8.0);
        vec3 inside = mix(color1.rgb, color2.rgb, swirl) * (0.06 + swirl * swirl * (0.5 + bass)) + vec3(1.0) * veins * (0.16 + bass * 0.6);
        inside += mix(color1.rgb, color2.rgb, 0.5) * pow(1.0 - z, 2.5) * 0.9;
        inside += vec3(1.0) * pow(max(dot(vec3(s, z), normalize(vec3(-0.5, 0.65, 0.57))), 0.0), 50.0) * 0.55;
        col = inside + vec3(1.0, 0.97, 0.95) * exp(-dot(s, s) * 9.0) * bass * 0.8;
    }
    col += color1.rgb * exp(-max(d - core, 0.0) * 22.0) * (0.06 + bass * 0.3) * step(core, d);
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 look = (mouse - 0.5) * touch;
    float bass = clamp((audioBand(0) + audioBand(1) + audioBand(2)) / 3.0, 0.0, 1.0);
    vec2 centre = vec2(0.0, 0.055) + look * 0.07;
    vec2 p = uv - centre;
    float haze = fbm(uv * 2.2 + vec2(time * 0.03, -time * 0.018));
    vec3 col = mix(vec3(0.03, 0.014, 0.06), vec3(0.003, 0.004, 0.012), smoothstep(0.0, 0.85, length(p)));
    col += mix(color1.rgb, color2.rgb, haze) * pow(haze, 3.0) * (0.14 + bass * 0.18);
    // beams standing in the air
    float angle = atan(p.x, p.y + 0.00001);
    float beams = vnoise(vec2(angle * 9.0, time * 0.25)) * vnoise(vec2(angle * 23.0 + 5.0, time * 0.37));
    col += mix(color1.rgb, color2.rgb, 0.5 + 0.5 * sin(angle * 2.0)) * smoothstep(0.25, 0.7, beams) * exp(-length(p) * 3.2) * (0.05 + bass * 0.22);
    float floor_ = -0.31;
    if (uv.y < floor_) {
        float below = floor_ - uv.y;
        // polished floor: mirrored sculpture, rippled and fading, over a faint grid
        vec2 m = vec2(uv.x + sin(below * 240.0 - time * 3.0) * below * 0.02, 2.0 * floor_ - uv.y * 1.0);
        m.y = floor_ + below * 2.6;
        col += sculpture(m - centre, bass, look) * 0.34 * exp(-below * 6.0);
        float depth = 0.06 / (below + 0.012);
        float gx = smoothstep(0.06, 0.0, abs(fract((uv.x * depth - look.x) * 3.0) - 0.5) - 0.44);
        float gz = smoothstep(0.1, 0.0, abs(fract(depth * 2.0 - time * 0.35) - 0.5) - 0.4);
        col += mix(color1.rgb, color2.rgb, clamp(uv.x + 0.5, 0.0, 1.0)) * max(gx, gz) * exp(-depth * 0.35) * (0.09 + bass * 0.14);
    }
    col += sculpture(p, bass, look);
    col += mix(color1.rgb, color2.rgb, clamp(uv.x + 0.5, 0.0, 1.0)) * exp(-abs(uv.y - floor_) * 260.0) * 0.45;
    // sparks orbiting in depth
    for (int i = 0; i < 34; ++i) {
        float k = float(i);
        float h = hash11(k * 3.3);
        float turn = time * (0.08 + 0.2 * h) * (mod(k, 2.0) * 2.0 - 1.0) + k * 2.4;
        float depth = sin(turn);
        float orbit = 0.32 + 0.36 * hash11(k + 9.0) + bass * 0.05;
        vec2 at = vec2(cos(turn) * orbit, depth * orbit * 0.28 + (hash11(k + 5.0) - 0.5) * 0.38);
        float size = 0.55 + 0.45 * (1.0 - depth);
        vec2 e = p - at;
        float level = audioBand(int(mod(k, 16.0))) * param1;
        float front = depth < 0.0 ? 1.0 : smoothstep(0.17, 0.24, length(p));
        col += mix(color1.rgb, color2.rgb, h) * (exp(-dot(e, e) * 90000.0 / size) + 0.1 * exp(-dot(e, e) * 2500.0)) * (0.25 + level * 1.3) * size * front;
    }
    col = col / (1.0 + col * 0.24) * 1.12;
    color = vec4(col, 1.0);
}
