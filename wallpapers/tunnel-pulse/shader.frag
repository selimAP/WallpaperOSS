// Tunnel Pulse: chasing an endless tunnel in an invented wedge-shaped coupe.
float polygonBand(vec2 p, float bottom, float top, float bottomHalf, float topHalf) {
    float k = clamp((p.y - bottom) / (top - bottom), 0.0, 1.0);
    float side = abs(p.x) - mix(bottomHalf, topHalf, k);
    return max(side * 0.9, max(bottom - p.y, p.y - top));
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float px = 1.4 / iResolution.y;
    float bass = clamp((audioBand(0) + audioBand(1) + audioBand(2)) / 3.0 * param2, 0.0, 1.2);
    float steer = mouse.x - 0.5;
    float travel = time * param1;

    vec2 vanish = vec2(steer * 0.22 + 0.03 * sin(travel * 0.31), 0.07 + (mouse.y - 0.5) * 0.06);
    vec2 p = uv - vanish;
    // rounded-square cross section, flat floor
    vec2 s = vec2(abs(p.x) * 0.62, p.y > 0.0 ? p.y : -p.y * 1.5);
    float radius = pow(pow(s.x, 4.0) + pow(s.y, 4.0), 0.25);
    float depth = 0.32 / max(radius, 0.004);
    float fade = smoothstep(0.01, 0.16, radius);
    bool road = p.y < 0.0 && -p.y * 1.5 > abs(p.x) * 0.62;

    vec3 col = color3.rgb * (0.35 + 0.65 * vnoise(vec2(depth * 6.0 + travel * 12.0, atan(abs(p.x), p.y) * 3.0)));
    float z = depth * 2.2 + travel * 3.0;
    float ringDist = abs(fract(z) - 0.5) / max(depth * depth * 1.5, 0.35);
    float alt = mod(floor(z), 4.0) < 0.5 ? 1.0 : 0.0;
    vec3 ringColor = mix(color1.rgb, color2.rgb, alt);

    if (!road) {
        col += ringColor * (smoothstep(0.035, 0.0, ringDist) * 1.1 + exp(-ringDist * 14.0) * (0.35 + bass * 0.4)) * fade;
        // continuous light rails along the walls
        float railDist = abs(p.y / (abs(p.x) + 0.001) - 0.24);
        col += color1.rgb * smoothstep(0.014, 0.0, railDist) * (0.5 + 0.5 * step(0.35, fract(z * 2.0))) * fade;
    } else {
        col *= 0.6;
        float lane = p.x / max(-p.y, 0.002);
        float dash = step(0.55, fract(depth * 3.5 + travel * 5.0));
        col += vec3(0.75, 0.78, 0.85) * smoothstep(0.045, 0.02, abs(abs(lane) - 0.62)) * dash * fade;
        col += color1.rgb * smoothstep(0.06, 0.02, abs(abs(lane) - 1.95)) * 0.7 * fade;
        col += ringColor * exp(-ringDist * 6.0) * 0.18 * fade;
        col += ringColor * exp(-abs(abs(lane) - 1.4) * 4.0) * exp(-ringDist * 5.0) * 0.18 * fade;
    }
    col += color1.rgb * exp(-radius * 14.0) * 0.5;

    // the car
    vec2 c = uv - vec2(steer * 0.1, -0.27 + 0.002 * sin(time * 17.0));
    c.x += c.y * steer * 0.12;
    // shadow and tail light reflection on the road
    col *= 1.0 - 0.75 * exp(-dot((c - vec2(0.0, -0.085)) * vec2(3.2, 18.0), (c - vec2(0.0, -0.085)) * vec2(3.2, 18.0)));
    col += color2.rgb * exp(-length((c - vec2(0.0, -0.13)) * vec2(4.0, 14.0))) * (0.3 + bass * 0.4);

    float wheels = max(abs(abs(c.x) - 0.215) - 0.043, abs(c.y + 0.055) - 0.038);
    col = mix(col, vec3(0.006), smoothstep(px, -px, wheels));
    float cabin = polygonBand(c, 0.045, 0.12, 0.2, 0.105);
    float body = polygonBand(c, -0.052, 0.05, 0.275, 0.235);
    float car = min(cabin, body);
    vec3 paint = mix(vec3(0.018, 0.02, 0.028), color3.rgb * 1.3, smoothstep(-0.05, 0.12, c.y));
    col = mix(col, paint, smoothstep(px, -px, car));
    float glass = polygonBand(c, 0.059, 0.108, 0.162, 0.095);
    col = mix(col, vec3(0.01, 0.015, 0.025) + ringColor * 0.12 * smoothstep(0.03, 0.0, abs(c.x * 0.5 + c.y - 0.1)),
              smoothstep(px, -px, glass));
    // outline catches the tunnel light
    col += ringColor * smoothstep(px * 2.0, 0.0, abs(car)) * smoothstep(-0.04, 0.1, c.y) * 0.7;
    col += color1.rgb * smoothstep(px * 1.5, 0.0, abs(c.y - 0.036)) * step(abs(c.x), 0.23) * 0.18;
    // spoiler lip
    col = mix(col, vec3(0.008), smoothstep(px, -px, max(abs(c.x) - 0.25, abs(c.y - 0.052) - 0.005)));

    // slanted twin light blades
    vec2 l = vec2(abs(c.x), c.y);
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        vec2 a = vec2(0.07 + k * 0.022, 0.004 + (1.0 - k) * 0.018);
        vec2 b = vec2(0.222 + k * 0.012, 0.018 + (1.0 - k) * 0.016);
        vec2 pa = l - a, ba = b - a;
        float d = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
        float glow = 0.75 + bass * 0.9;
        col = mix(col, color2.rgb * glow + 0.2 * bass, smoothstep(0.0042 + px, 0.0042 - px, d));
        col += color2.rgb * exp(-d * 75.0) * 0.28 * glow;
    }
    // diffuser and exhausts
    col = mix(col, vec3(0.004), smoothstep(px, -px, polygonBand(c, -0.058, -0.024, 0.13, 0.155)));
    col = mix(col, vec3(0.012), step(abs(c.y + 0.043), 0.012) * step(abs(c.x), 0.12) * step(0.75, fract(c.x * 24.0)));
    col += color1.rgb * smoothstep(px * 2.0, 0.0, abs(length(vec2(abs(c.x) - 0.17, c.y + 0.034)) - 0.012)) * 0.45;

    col *= 1.0 - 0.28 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
