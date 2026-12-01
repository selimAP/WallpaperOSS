// An energy core in its metal housing: turned steel, glass, plasma and arcs that answer the music.
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

// brushed metal ring: shading of a bevelled profile lit from the core and from above
vec3 turned(vec2 p, float r, float inner, float outer, float spin, vec3 coreLight, float seed) {
    float s = (r - inner) / (outer - inner);
    float bevel = smoothstep(0.18, 0.0, s) - smoothstep(0.82, 1.0, s);
    vec2 dir = p / max(r, 0.0001);
    vec3 n = normalize(vec3(-dir * bevel * 1.3, 1.0));
    vec3 l = normalize(vec3(-0.5, 0.7, 0.55));
    vec2 q = turn(spin) * p;
    float a = atan(q.y, q.x + 0.00001);
    float brushed = vnoise(vec2(r * 520.0, a * 5.0 + seed)) * 0.55 + vnoise(vec2(r * 130.0, a * 22.0)) * 0.45;
    float wear = fbm(q * 17.0 + seed * 3.0);
    vec3 base = color3.rgb * 3.2 + 0.045;
    base *= 0.6 + 0.55 * brushed + 0.3 * wear;
    float diffuse = max(dot(n, l), 0.0);
    float aniso = pow(abs(cos(atan(dir.y, dir.x + 0.00001) - 2.2)), 9.0);
    vec3 col = base * (0.35 + diffuse * 0.9) + vec3(0.8, 0.85, 0.95) * aniso * (0.05 + 0.14 * brushed);
    col += vec3(0.9) * pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.0), 34.0) * 0.35;
    // light of the core falling on the edges that face it
    col += coreLight * max(dot(n.xy, -dir), 0.0) * 0.9 / (1.0 + r * r * 14.0);
    col += coreLight * 0.07 / (1.0 + r * r * 9.0);
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = wUv(mouse * resolution);
    float bass = clamp((audioBand(0) + audioBand(1) + audioBand(2)) / 3.0 * param2, 0.0, 1.5);
    float mid = clamp((audioBand(5) + audioBand(7) + audioBand(9)) / 3.0 * param2, 0.0, 1.5);
    float t = time * param1;
    uv -= (m - uv * 0.0) * touch * 0.018;
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001);
    float heat = 0.75 + 0.55 * bass + 0.1 * sin(time * 1.7);
    vec3 coreLight = mix(color1.rgb, color2.rgb, clamp(bass * 0.8 - 0.2, 0.0, 1.0)) * heat;

    // back wall: dark panels with bolts
    vec2 g = uv * 5.5;
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec3 col = color3.rgb * (0.65 + 0.5 * hash21(id) + 0.25 * fbm(uv * 30.0));
    col *= 1.0 - 0.55 * smoothstep(0.46, 0.5, max(abs(f.x), abs(f.y)));
    col += vec3(0.1) * smoothstep(0.045, 0.02, length(abs(f) - 0.38)) * (0.5 + f.y);
    col += coreLight * 0.1 / (1.0 + r * r * 7.0) * (1.0 + 0.6 * smoothstep(0.43, 0.5, max(abs(f.x), abs(f.y))));

    // outer housing with vents that glow
    if (r < 0.485) {
        col = turned(uv, r, 0.4, 0.485, 0.0, coreLight, 1.0);
        float sector = fract((a / 6.2831853) * 12.0 + 0.5) - 0.5;
        float vent = smoothstep(0.3, 0.27, abs(sector)) * smoothstep(0.006, 0.0, abs(r - 0.443) - 0.016);
        float slats = smoothstep(0.35, 0.5, fract((r - 0.427) * 150.0));
        col = mix(col, coreLight * slats * (0.35 + 0.8 * audioBand(int(mod(floor(a / 6.2831853 * 12.0 + 6.5), 12.0)) + 2) * param2) + 0.008, vent);
        col += vec3(0.35) * smoothstep(0.011, 0.007, length(vec2((abs(sector) - 0.43) * r * 0.52, r - 0.443))) * (0.4 + uv.y);
    }
    col *= 1.0 - 0.65 * exp(-wSq((r - 0.4) * 130.0));
    // rotating ring with six clamps
    if (r < 0.398) {
        float spin = t * 0.22;
        vec2 q = turn(spin) * uv;
        float qa = atan(q.y, q.x + 0.00001);
        col = vec3(0.006, 0.008, 0.012) + coreLight * (0.1 + 0.35 * fbm(vec2(qa * 4.0, r * 30.0 - time))) * smoothstep(0.4, 0.28, r);
        float clamp_ = smoothstep(0.34, 0.31, abs(fract(qa / 6.2831853 * 6.0) - 0.5));
        if (r > 0.315 && r < 0.385 && clamp_ > 0.0) {
            vec3 c = turned(uv, r, 0.315, 0.385, spin, coreLight, 5.0);
            float groove = exp(-wSq((r - 0.35) * 420.0));
            c = mix(c, coreLight * (0.8 + mid), groove * step(abs(fract(qa / 6.2831853 * 6.0) - 0.5), 0.2));
            col = mix(col, c, clamp_);
        }
        col += coreLight * exp(-wSq((r - 0.318) * 300.0)) * 0.5 * (1.0 - clamp_);
    }
    // inner ring turning the other way, with a row of lamps
    if (r > 0.215 && r < 0.268) {
        float spin = -t * 0.37;
        col = turned(uv, r, 0.215, 0.268, spin, coreLight, 9.0);
        float slot = (a + spin) / 6.2831853 * 48.0;
        float lamp = smoothstep(0.32, 0.24, abs(fract(slot) - 0.5)) * smoothstep(0.008, 0.004, abs(r - 0.241));
        float on = 0.15 + 0.85 * step(hash11(floor(slot)) * 0.9, 0.25 + audioBand(int(mod(floor(slot), 16.0))) * param2);
        col = mix(col, coreLight * on * 1.4, lamp);
    }
    // glass sphere with the plasma inside
    float R = 0.19 + bass * 0.006;
    if (r < R) {
        vec2 s = uv / R;
        float z = sqrt(max(1.0 - dot(s, s), 0.0));
        vec2 w = s / (0.55 + z * 0.75);
        float n1 = fbm(turn(t * 0.31) * w * 2.6 + vec2(time * 0.23, -time * 0.17));
        float n2 = fbm(turn(-t * 0.23) * w * 4.8 + n1 * 2.4 + time * 0.35);
        float filaments = pow(1.0 - abs(n2 * 2.0 - 1.0), 7.0);
        vec3 plasma = coreLight * (0.18 + n1 * n1 * 1.2) + mix(coreLight, vec3(1.0), 0.55) * filaments * (0.75 + mid);
        plasma += vec3(1.0, 0.97, 0.93) * exp(-dot(s, s) * (13.0 - bass * 5.0)) * heat * 1.2;
        plasma *= 0.55 + 0.6 * z;
        // arcs reach towards the pointer
        vec2 aim = normalize(mix(vec2(cos(t * 0.7), sin(t * 0.9)), m, touch) + 0.00001);
        for (int i = 0; i < 3; ++i) {
            float k = float(i);
            vec2 dir = turn(k * 2.1 * (1.0 - touch * 0.85) + (k - 1.0) * 0.16) * aim;
            float along = dot(s, dir), across = dot(s, vec2(-dir.y, dir.x));
            across += (fbm(vec2(along * 6.0 - time * 5.0, k * 7.0 + floor(time * 9.0) * 0.37)) - 0.47) * 0.5 * along;
            plasma += mix(coreLight, vec3(1.0), 0.6) * exp(-abs(across) * 48.0) * step(0.0, along) * smoothstep(1.0, 0.2, along) * (0.35 + bass + touch * 0.6);
        }
        // reflections on the glass
        vec3 n = vec3(s, z);
        float shine = pow(max(dot(n, normalize(vec3(-0.5, 0.62, 0.6))), 0.0), 60.0);
        plasma += vec3(1.0) * shine * 0.65 + coreLight * pow(1.0 - z, 3.0) * 0.8;
        col = plasma;
    }
    col *= 1.0 - 0.5 * exp(-wSq((r - 0.205) * 110.0)) * step(R, r);
    // bloom, sparks and haze around the core
    col += coreLight * exp(-max(r - R, 0.0) * 16.0) * 0.28 * step(R, r) + coreLight * 0.035 / (1.0 + r * r * 5.0);
    for (int i = 0; i < 18; ++i) {
        float k = float(i);
        float life = fract(time * (0.18 + 0.2 * hash11(k)) + hash11(k + 3.0));
        float angle = hash11(k * 7.0 + floor(time * (0.18 + 0.2 * hash11(k)) + hash11(k + 3.0))) * 6.2831853;
        vec2 at = vec2(cos(angle), sin(angle)) * (R + life * 0.36);
        vec2 e = turn(-angle) * (uv - at);
        col += mix(coreLight, vec3(1.0), 0.4) * exp(-e.x * e.x * 9000.0 - e.y * e.y * 180000.0) * (1.0 - life) * (0.3 + bass);
    }
    col = col / (1.0 + col * 0.28) * 1.12;
    color = vec4(col, 1.0);
}
