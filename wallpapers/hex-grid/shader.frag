// A calm honeycomb: slow waves of light pass over dark bevelled tiles.
const vec2 HEX = vec2(1.0, 1.7320508);

// position inside the cell around p; the cell's centre is p minus the result
vec2 cellOf(vec2 p) {
    vec2 a = mod(p, HEX) - HEX * 0.5, b = mod(p - HEX * 0.5, HEX) - HEX * 0.5;
    return dot(a, a) < dot(b, b) ? a : b;
}

// distance to the border of a hexagon of half width 0.5, positive inside
float border(vec2 local) {
    vec2 q = abs(local);
    return 0.5 - max(q.x, dot(q, vec2(0.5, 0.8660254)));
}

float energy(vec2 c, vec2 pointer, float touch) {
    float t = time * param2;
    vec2 a = vec2(6.0 * sin(t * 0.071), 3.0 * cos(t * 0.093));
    float wave = wSq(0.5 + 0.5 * sin(length(c - a) * 0.62 - t * 0.9));
    float slow = wSq(0.5 + 0.5 * sin(dot(c, vec2(0.28, 0.17)) + t * 0.45 + 2.0 * vnoise(c * 0.11 + t * 0.03)));
    float own = hash21(floor(c * 2.3 + 0.5));
    float breath = wSq(wSq(0.5 + 0.5 * sin(t * (0.25 + 0.35 * own) + own * 40.0))) * step(0.82, own);
    float d = length(c - pointer);
    return wave * wave * 0.75 + slow * slow * 0.4 + breath * 0.5 + touch * exp(-d * d * 0.22) * 0.9;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float scale = 9.5 / param1;
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 p = uv * scale;
    vec2 pointer = wUv(mouse * resolution) * scale;
    float px = scale / resolution.y;
    vec2 local = cellOf(p);
    vec2 c = p - local;
    float inside = border(local);
    float e = energy(c, pointer, touch);

    vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(-0.8, 0.8, (c.x + c.y * 0.6) / scale + 0.35 * sin(time * 0.05)));
    // the tile: raised, lit from the upper left, with a narrow bevel
    float tile = smoothstep(0.045 - px, 0.045 + px, inside);
    float slope = dot(normalize(local + 0.0001), vec2(-0.55, 0.83));
    float bevel = 1.0 - smoothstep(0.055, 0.125, inside);
    vec3 face = color3.rgb * (1.25 + 0.5 * dot(local, vec2(-0.5, 0.75))) + 0.012;
    face += color3.rgb * bevel * slope * 0.9 + vec3(0.05) * bevel * max(slope, 0.0);
    face += tint * e * (0.1 + 0.16 * (1.0 - smoothstep(0.05, 0.42, inside)));
    // light in the grooves, with a soft halo onto the neighbouring tiles
    vec3 groove = color3.rgb * 0.35 + tint * e * 0.95;
    vec3 col = mix(groove, face, tile);
    col += tint * e * e * exp(-abs(inside - 0.045) * 17.0) * 0.5;
    // a fine inner ring appears on the tiles the wave is passing
    col += tint * (1.0 - smoothstep(0.006, 0.006 + 1.5 * px, abs(inside - 0.17))) * smoothstep(0.55, 1.2, e) * 0.5;
    col *= 1.0 - 0.38 * dot(uv * 0.75, uv * 0.75);
    col = col / (1.0 + col * 0.18) * 1.08;
    col += (hash21(fragCoord) - 0.5) / 200.0;
    color = vec4(col, 1.0);
}
