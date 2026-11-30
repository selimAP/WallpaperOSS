// Whale of Clouds: a gentle giant drifting over a sleeping village.
float ellipse(vec2 p, vec2 center, vec2 radius, float angle) {
    p -= center;
    p = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p;
    return (length(p / radius) - 1.0) * min(radius.x, radius.y);
}
float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float flipper(vec2 p, float t) {
    float flap = 0.22 * sin(t * 0.8);
    vec2 fin = p - vec2(-0.12, -0.07);
    fin = mat2(cos(flap), -sin(flap), sin(flap), cos(flap)) * fin;
    return ellipse(fin, vec2(0.085, -0.09), vec2(0.155, 0.04), 0.78);
}

// whale faces left, body from x = -0.4 to 0.5
float whale(vec2 p, float t) {
    float bend = smoothstep(-0.1, 0.5, p.x);
    p.y -= bend * bend * 0.075 * sin(t - p.x * 3.5);

    float h = clamp((p.x + 0.23) / 0.66, 0.0, 1.0);
    float r = mix(0.17, 0.034, pow(h, 0.85));
    float d = length(p - vec2(mix(-0.23, 0.43, h), mix(0.0, 0.025, h))) - r;
    d = smin(d, ellipse(p, vec2(-0.24, -0.018), vec2(0.19, 0.135), 0.08), 0.05);
    d = smin(d, ellipse(p, vec2(0.468, 0.072), vec2(0.105, 0.036), -0.62), 0.05);
    d = smin(d, ellipse(p, vec2(0.475, -0.018), vec2(0.098, 0.033), 0.55), 0.05);
    return smin(d, flipper(p, t), 0.025);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float px = 1.2 / iResolution.y;
    float par = mouse.x - 0.5;
    float t = time * param1;

    vec3 col = mix(color2.rgb * 0.62, color3.rgb, smoothstep(-0.4, 0.38, uv.y));
    vec3 stars = vec3(0.0);
    for (int i = 0; i < 2; ++i) {
        float scale = 28.0 + float(i) * 34.0;
        vec2 g = uv * scale + float(i) * 11.0;
        vec2 id = floor(g);
        float h = hash21(id);
        if (h > 0.9)
            stars += smoothstep(0.11, 0.0, length(fract(g) - 0.2 - 0.6 * hash22(id)))
                   * (0.35 + 0.65 * fract(h * 41.0)) * (0.75 + 0.25 * sin(time * 1.5 + h * 80.0));
    }
    col += stars * smoothstep(-0.3, 0.1, uv.y);
    float haze = smoothstep(0.45, 0.9, fbm(uv * vec2(1.4, 4.5) + vec2(time * 0.012, 0.0)));
    col = mix(col, color2.rgb, haze * 0.3);

    // the whale: soft noisy outline, shaded like moonlit cloud
    vec2 center = vec2(-par * 0.06 + 0.03 * sin(t * 0.11), 0.1 + 0.025 * sin(t * 0.37));
    vec2 p = (uv - center) / 0.92;
    vec2 drift = vec2(-time * 0.025, time * 0.006);
    float puff = fbm(p * 9.0 + drift) - 0.47;
    float fine = fbm(p * 24.0 - drift * 2.0) - 0.47;
    float d = whale(p, t * 0.9) + (puff * 0.05 + fine * 0.02) * param2 * (1.0 - 0.45 * smoothstep(0.15, 0.45, p.x));
    float density = smoothstep(0.03, -0.035, d);
    float above = whale(p + vec2(-0.025, 0.045), t * 0.9) + puff * 0.1;
    float lit = smoothstep(-0.07, 0.045, above);
    vec3 body = mix(color2.rgb * 0.95, color1.rgb, clamp(lit * 0.85 + puff * 0.9 + smoothstep(-0.05, 0.14, p.y) * 0.35, 0.0, 1.0));
    float grooves = smoothstep(0.55, 1.0, abs(fract((p.y + p.x * p.x * 0.18) * 38.0) - 0.5) * 2.0);
    body *= 1.0 - 0.14 * grooves * smoothstep(-0.02, -0.07, p.y) * smoothstep(0.12, -0.1, p.x);
    // the near flipper stands out in front of the body
    float near = flipper(p, t * 0.9) + puff * 0.035 * param2;
    body = mix(body, body * 0.8, smoothstep(0.045, 0.0, near) * smoothstep(-0.005, 0.02, near));
    body = mix(body, mix(color2.rgb, color1.rgb, 0.5 + puff), smoothstep(0.012, -0.02, near) * 0.8);
    body += stars * 0.55;
    col += color1.rgb * exp(-max(d, 0.0) * 22.0) * 0.16;
    col = mix(col, body, density * 0.94);
    // closed, smiling eye and mouth line
    vec2 e = p - vec2(-0.305, -0.005);
    col = mix(col, color3.rgb, smoothstep(0.0035 + px, 0.0035 - px, abs(length(e) - 0.018)) * step(e.y, -0.006) * 0.85);
    float mouth = p.y + 0.07 - 0.9 * wSq(p.x + 0.28);
    col = mix(col, color2.rgb * 0.55, smoothstep(0.003 + px, 0.0, abs(mouth)) * smoothstep(-0.4, -0.35, p.x) * smoothstep(-0.18, -0.24, p.x) * 0.65);

    // hills and village
    float far = -0.29 + 0.055 * vnoise(vec2((uv.x + par * 0.02) * 2.4, 3.0));
    col = mix(col, color3.rgb * 0.75 + color2.rgb * 0.08, smoothstep(px, -px, uv.y - far));
    float x = uv.x + par * 0.05;
    float ground = -0.4 + 0.04 * sin(x * 2.3 + 0.6) + 0.015 * vnoise(vec2(x * 7.0, 9.0));
    float column = floor(x / 0.085);
    float h = hash11(column * 2.17 + 4.0);
    float local = (fract(x / 0.085) - 0.5) * 0.085;
    if (h > 0.3) {
        float base = -0.4 + 0.04 * sin((column + 0.5) * 0.085 * 2.3 + 0.6);
        float wall = base + 0.025 + 0.025 * fract(h * 7.0);
        float halfWidth = 0.021 + 0.012 * fract(h * 13.0);
        float house = max(abs(local) - halfWidth, uv.y - wall);
        float roof = max(wall - uv.y, uv.y - wall - (halfWidth + 0.008 - abs(local)) * 0.85);
        col = mix(col, color3.rgb * 0.32, smoothstep(px, -px, min(house, roof)));
        float window = max(abs(local - (fract(h * 29.0) - 0.5) * 0.018) - 0.0055, abs(uv.y - wall + 0.017) - 0.0065);
        float on = step(0.4, fract(h * 53.0));
        col = mix(col, color4.rgb, smoothstep(px, -px, window) * on);
        col += color4.rgb * exp(-max(window, 0.0) * 75.0) * on * 0.16;
    }
    col = mix(col, color3.rgb * 0.22, smoothstep(px, -px, uv.y - ground));
    color = vec4(col, 1.0);
}
