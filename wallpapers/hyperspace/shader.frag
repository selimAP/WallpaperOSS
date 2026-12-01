// Faster than light: layers of stretched stars, a twisting cloud tunnel and a blinding point ahead.
vec3 streaks(vec2 p, float t, float layer, float stretch) {
    float r = length(p), a = atan(p.y, p.x + 0.00001) / 6.2831853 + 0.5;
    float count = 90.0 + layer * 70.0;
    float slot = a * count;
    float id = mod(floor(slot), count);
    float across = (fract(slot) - 0.2 - 0.6 * hash11(id + layer * 31.0)) / count * 6.2831853 * r;
    // distance along the flight: grows fast towards the edge of the picture
    float speed = 0.45 + 0.9 * hash11(id * 3.0 + layer);
    float travel = fract(hash11(id * 7.0 + layer * 3.0) + t * speed * 0.32);
    float head = travel * travel * 1.35;
    float len = stretch * (0.02 + head * 0.55) * speed;
    float s = (r - head + len) / max(len, 0.001);
    float body = smoothstep(0.0, 0.7, s) * smoothstep(1.04, 0.99, s);
    float width = 0.0006 + 0.0028 * head * (0.5 + hash11(id + 9.0));
    float line = exp(-across * across / (width * width)) + 0.16 * exp(-across * across / (width * width * 30.0));
    vec3 tint = mix(color1.rgb, color2.rgb, step(0.62, hash11(id * 5.0 + layer)));
    tint = mix(tint, vec3(1.0), smoothstep(0.75, 1.0, s) * 0.7);
    return tint * line * body * step(hash11(id * 11.0 + layer), 0.18 + 0.45 * param2) * smoothstep(0.0, 0.25, travel);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    // the pointer steers: the point we fly towards moves
    vec2 aim = (wUv(mouse * resolution)) * touch * 0.55 + vec2(sin(time * 0.17), cos(time * 0.23)) * 0.025;
    vec2 p = uv - aim * (1.0 - smoothstep(0.0, 1.1, length(uv - aim)) * 0.35);
    float t = time * param1;
    float r = length(p), a = atan(p.y, p.x + 0.00001);
    float twist = a + 0.55 / (r + 0.12) * 0.35 + t * 0.05;
    vec2 ring = vec2(cos(twist), sin(twist));
    float depth = 0.28 / (r + 0.03) + t * 0.55;
    float n1 = fbm(ring * 2.2 + vec2(depth * 0.55, depth * 0.31));
    float n2 = fbm(ring * 5.5 + vec2(-depth * 0.9, depth * 0.72) + n1 * 2.0);
    vec3 col = color3.rgb * (0.7 + n1);
    vec3 cloud = mix(color1.rgb, color1.bgr * 0.7 + vec3(0.16, 0.0, 0.2), smoothstep(0.35, 0.7, n2));
    col += cloud * pow(smoothstep(0.32, 0.82, n1 * 0.55 + n2 * 0.55), 2.2) * smoothstep(0.03, 0.4, r) * 0.55;
    float lanes = pow(max(1.0 - abs(n2 * 2.0 - 1.0), 0.0), 9.0);
    col += mix(color1.rgb, vec3(1.0), 0.4) * lanes * smoothstep(0.1, 0.55, r) * 0.2;
    // colour fringes towards the edges, like glass at great speed
    float fringe = 0.006 * r * r * 4.0;
    for (int i = 0; i < 3; ++i) {
        float layer = float(i);
        float weight = 1.0 - layer * 0.18;
        vec3 mid_ = streaks(p, t * (1.0 + layer * 0.35), layer, 1.0 + 0.35 * param1);
        col.g += mid_.g * weight * 1.25;
        col.r += streaks(p * (1.0 + fringe), t * (1.0 + layer * 0.35), layer, 1.0 + 0.35 * param1).r * weight * 1.25;
        col.b += streaks(p * (1.0 - fringe), t * (1.0 + layer * 0.35), layer, 1.0 + 0.35 * param1).b * weight * 1.25;
    }
    float pulse = 0.9 + 0.1 * vnoise(vec2(t * 2.3, 4.0));
    col += color2.rgb * (exp(-r * r * 240.0) * 0.9 + exp(-r * 9.0) * 0.28) * pulse;
    col += color1.rgb * exp(-r * 3.4) * 0.22;
    col += mix(color1.rgb, vec3(1.0), 0.5) * exp(-abs(p.y) * 190.0) * exp(-abs(p.x) * 4.5) * 0.28 * pulse;
    col = col / (1.0 + col * 0.3) * 1.15;
    color = vec4(col, 1.0);
}
