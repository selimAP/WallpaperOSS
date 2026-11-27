// Ocean at golden hour.
float waveHeight(vec2 p, float t) {
    float h = 0.0, a = 0.5;
    for (int i = 0; i < 4; ++i) {
        h += a * vnoise(p + vec2(t * 0.35, t * (0.5 + float(i) * 0.12)));
        p = mat2(1.7, 1.1, -1.1, 1.7) * p;
        a *= 0.48;
    }
    return h;
}

vec3 sky(vec2 p, vec2 sunPos) {
    float d = length(p - sunPos);
    vec3 col = mix(color1.rgb, color2.rgb, smoothstep(0.0, 0.42, p.y));
    col += color3.rgb * (0.55 * exp(-d * 4.5) + 0.25 * exp(-d * 1.5));
    col = mix(col, vec3(1.0, 0.93, 0.78), smoothstep(0.072, 0.066, d));
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float t = time * param1;
    float horizon = 0.02;
    vec2 sunPos = vec2((mouse.x - 0.5) * -0.05, param2 * 0.25);
    vec3 col;

    if (uv.y > horizon) {
        vec2 p = vec2(uv.x, uv.y - horizon);
        col = sky(p, sunPos);
        float cloud = fbm(vec2(p.x * 2.2 + time * 0.008, p.y * 11.0));
        float c = smoothstep(0.48, 0.82, cloud) * smoothstep(0.02, 0.12, p.y) * smoothstep(0.5, 0.2, p.y);
        vec3 cloudColor = mix(color2.rgb * 0.55, color3.rgb * 1.1, exp(-length(p - sunPos) * 2.5));
        col = mix(col, cloudColor, c * 0.85);
    } else {
        float dy = horizon - uv.y;
        float z = 0.22 / (dy + 0.006);
        vec2 p = vec2(uv.x * z * 3.2, z * 3.4);
        float e = 0.12;
        float h = waveHeight(p, t);
        float detail = exp(-z * 0.12);
        vec2 slope = vec2(waveHeight(p + vec2(e, 0.0), t) - h, waveHeight(p + vec2(0.0, e), t) - h) / e * detail;
        vec2 reflected = vec2(uv.x + slope.x * 0.07, dy + slope.y * 0.11);
        reflected.y = abs(reflected.y) + 0.002;
        vec3 mirror = sky(reflected, sunPos);
        float fresnel = clamp(0.35 + 0.65 * exp(-dy * 6.0) + slope.y * 0.25, 0.0, 1.0);
        vec3 deep = color2.rgb * 0.16 + vec3(0.004, 0.02, 0.035);
        col = mix(deep, mirror, fresnel);
        float path = exp(-pow((uv.x - sunPos.x) / (0.035 + dy * 0.45), 2.0));
        float sparkle = smoothstep(0.12, 0.65, slope.y + 0.25 * vnoise(p * 4.0 + t));
        col += color3.rgb * path * sparkle * 0.85;
        col = mix(col, sky(vec2(uv.x, 0.002), sunPos), exp(-dy * 60.0) * 0.8);
    }
    color = vec4(col, 1.0);
}
