//! Hex Pulse | Waves of light travelling across a hexagonal grid, following the cursor. | Pulse=#2cf0c8; Accent=#7a5cff; Background=#070b14 | Cell size:0.4:2:1; Pulse speed:0:2.5:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec2 p = uv * 13.0 / param1;
    vec2 s = vec2(1.0, 1.7320508);
    vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
    vec2 local = dot(a, a) < dot(b, b) ? a : b;
    vec2 id = p - local;
    vec2 centre = id * param1 / 13.0;
    vec2 q = abs(local);
    float edge = 0.5 - max(q.x, dot(q, normalize(s)));
    float h = hash21(floor(id * 3.0));
    float dist = length(centre - wMouse());
    float wave = pow(0.5 + 0.5 * sin(length(centre - vec2(0.3 * sin(time * 0.13), 0.2 * cos(time * 0.17))) * 14.0 - time * 2.2 * param2), 6.0);
    float near = exp(-dist * dist * 22.0);
    float blink = pow(0.5 + 0.5 * sin(time * (0.4 + h) + h * 40.0), 14.0) * step(0.7, h);
    vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(-0.6, 0.6, centre.x + 0.4 * sin(time * 0.2)));
    float energy = wave * 0.45 + near * 0.9 + blink * 0.7;
    vec3 col = color3.rgb * (1.0 + 0.5 * h);
    col += tint * smoothstep(0.05, 0.11, edge) * energy * 0.4;
    float rim = abs(edge - 0.075);
    col += tint * smoothstep(0.035, 0.0, rim) * (0.17 + energy);
    col += tint * exp(-rim * 14.0) * energy * 0.16;
    col += tint * smoothstep(0.1, 0.0, length(local)) * blink;
    col *= 1.0 - 0.4 * dot(uv * 0.8, uv * 0.8);
    color = vec4(col, 1.0);
}
