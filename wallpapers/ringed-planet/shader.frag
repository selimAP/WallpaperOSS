//! Ringed Giant | A banded gas giant with rings and a small moon. | Planet bands=#d98f5c; Rings=#e9d6b4; Space=#080a1c | Rotation:0:2.5:1; Ring brightness:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 m = (mouse - 0.5) * 0.05;
    vec3 col = color3.rgb + wStars(uv + m * 0.4, 32.0, 0.16) + wStars(uv + m * 0.2, 70.0, 0.1) * 0.7;
    col += vec3(0.2, 0.12, 0.35) * pow(fbm(uv * 2.2 + 8.0), 3.0);
    vec2 p = wRot(-0.34) * (uv - vec2(0.2, -0.02) + m);
    vec3 light = normalize(vec3(-0.75, 0.35, 0.55));
    float R = 0.27;
    float d = length(p);
    vec2 flat_ = vec2(p.x, p.y * 3.6);
    float rr = length(flat_) / R;
    float ring = step(1.35, rr) * step(rr, 2.35) * (0.25 + 0.75 * vnoise(vec2(rr * 24.0, 1.0))) * (1.0 - 0.9 * smoothstep(0.035, 0.0, abs(rr - 1.85)));
    ring *= smoothstep(1.35, 1.42, rr) * smoothstep(2.35, 2.2, rr);
    float behindShadow = smoothstep(R * 0.95, R * 1.05, length(flat_ - vec2(0.17, -0.22)));
    if (d < R) {
        vec3 n = vec3(p / R, sqrt(1.0 - d * d / (R * R)));
        vec3 q = n;
        q.yz = wRot(0.25) * q.yz;
        float lon = atan(q.x, q.z) + time * 0.06 * param1;
        float swirl = fbm(vec2(lon * 2.5, q.y * 9.0));
        float bands = vnoise(vec2(q.y * 13.0 + swirl * 1.8, 3.0));
        vec3 surf = mix(color1.rgb * 0.55, color2.rgb, bands);
        surf = mix(surf, color1.rgb, smoothstep(0.35, 0.75, swirl));
        surf = mix(surf, color1.rgb * 1.25 + 0.15, smoothstep(0.1, 0.0, length(vec2(fract(lon / 6.2831853) - 0.5, (q.y + 0.28) * 0.6) * vec2(1.0, 1.7)) - 0.03));
        float lit = smoothstep(-0.2, 0.8, dot(n, light));
        float shade = 1.0 - 0.6 * smoothstep(0.045, 0.0, abs(p.y + 0.35 * p.x * p.x / R - 0.055));
        col = mix(col, surf * (0.04 + 1.05 * lit) * shade, wFill(d - R));
    }
    col += color1.rgb * exp(-max(d - R, 0.0) * 45.0) * 0.22 * smoothstep(0.1, -0.2, p.x - p.y) * step(R, d);
    float front = step(p.y, 0.0);
    float visible = max(front, step(R, d));
    col = mix(col, color2.rgb * (0.35 + 0.75 * mix(1.0, behindShadow, 1.0 - front)), clamp(ring * visible * param2 * 0.85, 0.0, 1.0));
    float orbit = time * 0.045 * param1 + 0.7;
    vec2 mc = vec2(-0.42 + 0.12 * cos(orbit), 0.22 + 0.05 * sin(orbit)) - m * 1.6;
    vec2 mq = (uv - mc) / 0.045;
    if (dot(mq, mq) < 1.0) {
        vec3 n = vec3(mq, sqrt(1.0 - dot(mq, mq)));
        col = vec3(0.6, 0.62, 0.68) * (0.03 + max(dot(n, light), 0.0)) * (0.6 + 0.7 * fbm(mq * 3.0 + 2.0));
    }
    color = vec4(col, 1.0);
}
