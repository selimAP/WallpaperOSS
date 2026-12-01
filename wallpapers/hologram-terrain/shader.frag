// A holographic mountain map floating above a projector table, traced through its height field.
layout(binding = 1) uniform sampler2D tex0; // height map from tools/scenes/space.py
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

float ground(vec2 q) {
    float edge = smoothstep(1.0, 0.45, length(q));
    return (texture(tex0, q * 0.5 + 0.5, 0.0).r * 0.55 * param2 + 0.02) * edge;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = wUv(mouse * resolution);
    // the pointer turns and tilts the table
    float yaw = time * 0.09 * param1 + (mouse.x - 0.5) * 2.6 * touch;
    float pitch = 0.52 - (mouse.y - 0.5) * 0.5 * touch;
    vec3 target = vec3(0.0, 0.1, 0.0);
    vec3 ro = target + vec3(0.0, sin(pitch), -cos(pitch)) * 2.55;
    vec3 fw = normalize(target - ro), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw)), up = cross(fw, rt);
    vec3 rd = normalize(fw * 1.75 + rt * uv.x + up * uv.y);

    // dim room
    vec3 col = color3.rgb * (0.9 - 0.45 * length(uv)) + color1.rgb * exp(-wSq((uv.y + 0.05) * 2.4) - uv.x * uv.x * 1.6) * 0.07;
    col *= 0.93 + 0.14 * vnoise(uv * 240.0);

    // the table below the hologram
    float tableT = (-0.14 - ro.y) / rd.y;
    if (rd.y < 0.0 && tableT > 0.0) {
        vec3 hit = ro + rd * tableT;
        float r = length(hit.xz);
        vec2 q = turn(yaw) * hit.xz;
        if (r < 1.34) {
            float a = atan(q.y, q.x + 0.00001);
            vec3 top = vec3(0.012, 0.016, 0.022) + color1.rgb * 0.09 * exp(-r * r * 1.5);
            top += color1.rgb * (exp(-wSq((r - 1.08) * 110.0)) * 0.75 + exp(-wSq((r - 1.2) * 190.0)) * 0.35);
            top += color1.rgb * step(0.8, fract(a * 28.647)) * exp(-wSq((r - 1.14) * 65.0)) * 0.45;
            top += color2.rgb * step(0.93, fract(a / 6.2831853 * 3.0 - time * 0.09)) * exp(-wSq((r - 1.27) * 80.0)) * 0.9;
            top += color1.rgb * exp(-wSq((r - 0.28) * 55.0)) * 0.6 + vec3(1.0) * exp(-r * r * 60.0) * 0.5;
            // brushed metal rim catching light
            top += vec3(0.16, 0.18, 0.22) * smoothstep(1.28, 1.34, r) * (0.4 + 0.6 * pow(abs(cos(atan(hit.z, hit.x + 0.00001) + 0.7)), 6.0));
            col = top;
        } else {
            col += color1.rgb * exp(-(r - 1.34) * 7.0) * 0.12;
        }
    }

    // march through the box that holds the map, collecting light
    vec3 o = ro, d = rd;
    o.xz = turn(yaw) * o.xz;
    d.xz = turn(yaw) * d.xz;
    float b = dot(o, d), c = dot(o, o) - 1.2;
    float disc = b * b - c;
    vec3 glow = vec3(0.0);
    float opacity = 0.0;
    if (disc > 0.0) {
        float t = max(-b - sqrt(disc), 0.0), end = -b + sqrt(disc);
        float prev = 1.0;
        for (int i = 0; i < 70; ++i) {
            vec3 p = o + d * t;
            if (t > end || opacity > 0.97)
                break;
            if (length(p.xz) < 1.0 && p.y > -0.02 && p.y < 0.75) {
                float h = ground(p.xz);
                float gap = p.y - h;
                if (gap < 0.003 && prev >= 0.003) {
                    // surface: grid lines, height contours and a scanning ring
                    float level = clamp(h / (0.42 * param2 + 0.001), 0.0, 1.0);
                    vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(0.35, 0.9, level));
                    float grid = max(smoothstep(0.11, 0.0, abs(fract(p.x * 17.0) - 0.5) - 0.39), smoothstep(0.11, 0.0, abs(fract(p.z * 17.0) - 0.5) - 0.39));
                    float lines = smoothstep(0.17, 0.0, abs(fract(h * 34.0) - 0.5));
                    float e = 0.012;
                    vec3 n = normalize(vec3(h - ground(p.xz + vec2(e, 0.0)), e, h - ground(p.xz + vec2(0.0, e))));
                    float lit = 0.35 + 0.75 * max(dot(n, normalize(vec3(-0.5, 0.65, -0.4))), 0.0);
                    float scan = exp(-wSq((length(p.xz) - fract(time * 0.16) * 1.15) * 26.0));
                    vec2 mp = m - uv;
                    float spot = exp(-dot(mp, mp) * 60.0) * touch;
                    float land = smoothstep(0.035, 0.16, level);
                    vec3 s = tint * (0.07 * lit * land + grid * (0.22 + 0.45 * land) * lit + lines * 0.55 * land + scan * (0.18 + 0.5 * land) + spot * 0.9);
                    float a = clamp(0.08 + land * 0.5 + grid * 0.3 + lines * 0.3 * land, 0.0, 1.0);
                    glow += s * (1.0 - opacity);
                    opacity += a * (1.0 - opacity) * 0.85;
                }
                prev = gap;
                // faint light standing in the air above the ground
                glow += mix(color1.rgb, color2.rgb, p.y * 1.6) * exp(-max(gap, 0.0) * 28.0) * 0.0028 * (1.0 - opacity);
                t += clamp(abs(gap) * 0.45, 0.006, 0.06);
            } else {
                prev = 1.0;
                t += 0.035;
            }
        }
    }
    float flicker = 0.94 + 0.06 * vnoise(vec2(time * 13.0, 2.0)) - 0.05 * step(0.985, hash11(floor(time * 8.0)));
    float scanline = 0.86 + 0.14 * sin(fragCoord.y * 2.1 - time * 6.0);
    col = col * (1.0 - opacity * 0.55) + glow * scanline * flicker * 1.15;
    // light dust in the beam
    vec2 g = uv * 34.0 + vec2(sin(time * 0.1), -time * 0.35);
    vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id);
    col += color1.rgb * exp(-dot(f, f) * 160.0) * step(0.9, hash21(id + 4.0)) * exp(-uv.x * uv.x * 4.0) * smoothstep(-0.25, 0.0, uv.y) * smoothstep(0.35, 0.05, uv.y) * 0.5;
    col = col / (1.0 + col * 0.25) * 1.1;
    color = vec4(col, 1.0);
}
