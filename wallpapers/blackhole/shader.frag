// Black hole with a glowing accretion disk and gravitationally lensed stars.
vec3 stars(vec2 p) {
    vec3 col = vec3(0.0);
    for (int i = 0; i < 2; ++i) {
        float scale = 22.0 + float(i) * 26.0;
        vec2 g = p * scale + float(i) * 13.0;
        vec2 id = floor(g);
        float h = hash21(id);
        if (h > 0.9)
            col += mix(vec3(0.65, 0.75, 1.0), vec3(1.0, 0.82, 0.65), fract(h * 23.0))
                 * smoothstep(0.1, 0.0, length(fract(g) - 0.2 - 0.6 * hash22(id))) * (0.3 + fract(h * 57.0));
    }
    return col;
}

// noise on a circle, so there is no seam
float streaks(float radius, float spin, float offset) {
    vec2 q = vec2(cos(spin), sin(spin));
    return vnoise(q * 2.0 + radius * 38.0 + offset) * 0.55 + vnoise(q * 6.0 + radius * 95.0 + offset) * 0.45;
}

vec3 disk(float radius, float angle) {
    float inner = 0.17, outer = 0.62;
    if (radius < inner || radius > outer)
        return vec3(0.0);
    // The inner disk turns faster. Two layers that restart in turn keep this from
    // winding up into noise after hours of running.
    float speed = param1 * 0.35 / (radius + 0.08);
    float first = fract(time / 24.0), second = fract(time / 24.0 + 0.5);
    float streak = mix(streaks(radius, angle + first * 24.0 * speed, 0.0),
                       streaks(radius, angle + second * 24.0 * speed, 7.3), abs(first * 2.0 - 1.0));
    float body = smoothstep(inner, inner + 0.03, radius) * pow(smoothstep(outer, inner, radius), 1.6);
    vec3 tint = mix(color2.rgb, color1.rgb, smoothstep(inner, 0.42, radius));
    tint = mix(tint, vec3(1.0, 0.96, 0.9), smoothstep(0.28, inner, radius) * 0.75);
    return tint * body * (0.25 + 1.7 * streak * streak) * param2;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    uv += (mouse - 0.5) * 0.03;
    float tilt = -0.18;
    vec2 p = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * uv;
    float d = length(p);
    float hole = 0.125;

    vec2 bent = p * (1.0 - 0.032 / (d * d + 0.004));
    float swirl = time * 0.004;
    vec3 col = stars(mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl)) * bent + 3.0);
    col += color2.rgb * 0.045 * pow(fbm(bent * 2.0 + 5.0), 2.0);

    // far side of the disk, lifted above and below the hole by lensing
    float lensRadius = (d - hole) * 2.6 + 0.17;
    float arc = p.y > 0.0 ? 1.0 : 0.35;
    col += disk(lensRadius, atan(p.y, p.x) * 1.0 + 1.3) * arc * smoothstep(0.0, 0.14, abs(p.y) + max(abs(p.x) - 0.2, 0.0) * -0.2 + 0.02) * 0.8;

    col *= smoothstep(hole - 0.003, hole + 0.004, d);
    col += vec3(1.0, 0.85, 0.65) * exp(-abs(d - hole - 0.008) * 230.0) * 0.8;
    col += color1.rgb * exp(-max(d - hole, 0.0) * 13.0) * 0.18 * step(hole, d);

    // near side of the disk, drawn in front
    vec2 flat_ = vec2(p.x, p.y * 4.6);
    float r = length(flat_);
    vec3 front = disk(r, atan(flat_.y, flat_.x));
    float visible = p.y < 0.0 ? 1.0 : smoothstep(hole - 0.004, hole + 0.02, d);
    float beaming = 1.0 - 0.45 * clamp(p.x / 0.5, -1.0, 1.0);
    float alpha = clamp(dot(front, vec3(0.7)), 0.0, 1.0) * visible;
    col = col * (1.0 - alpha * 0.8) + front * visible * beaming;

    col = col / (1.0 + col * 0.25) * 1.1;
    color = vec4(col, 1.0);
}
