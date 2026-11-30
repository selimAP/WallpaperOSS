//! Elastic Dot Field | A calm grid of dots that bends away from your cursor. | Dots=#5a6b8c; Excited=#ffb454; Background=#0e1118 | Dot spacing:0.5:2:1; Cursor force:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 m = wMouse();
    float cell = 0.032 * param1;
    vec2 d = uv - m;
    float dist = length(d);
    float force = exp(-dist * dist * 28.0) * param2;
    float ripple = sin(dist * 34.0 - time * 3.0) * exp(-dist * 4.5) * param2;
    // inverse displacement: sample the grid closer to the cursor
    vec2 p = uv - d / max(dist, 0.001) * (force * 0.075 + ripple * 0.008) * smoothstep(0.0, 0.08, dist);
    float drift = vnoise(p * 2.4 + vec2(time * 0.09, -time * 0.05));
    p += (vec2(drift, vnoise(p * 2.4 + 9.0 - time * 0.07)) - 0.5) * 0.02;
    vec2 id = floor(p / cell + 0.5);
    vec2 q = p - id * cell;
    float wave = smoothstep(0.52, 0.85, vnoise(id * cell * 3.0 + vec2(time * 0.13, time * 0.08)));
    float excite = clamp(force * 1.4 + abs(ripple) * 0.9 + wave * 0.65, 0.0, 1.0);
    float radius = cell * (0.1 + 0.2 * excite);
    float dotD = length(q) - radius;
    vec3 col = color3.rgb * (1.2 - 0.45 * length(uv));
    col += color2.rgb * exp(-dist * 7.0) * 0.07 * param2;
    vec3 tint = mix(color1.rgb, color2.rgb, excite);
    col = mix(col, tint, wFill(dotD) * (0.65 + 0.35 * excite));
    col += tint * exp(-max(dotD, 0.0) / cell * 7.0) * excite * 0.18;
    color = vec4(col, 1.0);
}
