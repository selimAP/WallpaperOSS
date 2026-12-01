// A night reef (tools/scenes/jellyfish.py) with jellyfish computed in three dimensions:
// a glass-like bell seen from slightly below, canals, glands, frilled arms and trailing threads.
layout(binding = 1) uniform sampler2D tex0; // reef
layout(binding = 2) uniform sampler2D tex1; // r: nearness

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// contraction 0..1: a quick stroke, a slow recovery
float stroke(float phase) {
    float s = fract(phase);
    return s < 0.28 ? smoothstep(0.0, 0.28, s) : 1.0 - smoothstep(0.28, 1.0, s);
}

// q: position relative to the bell in units of its radius, y upwards. Returns light (rgb) and cover (a).
vec4 jelly(vec2 q, float phase, float seed, float soft, vec3 tint) {
    float squeeze = stroke(phase);
    float wide = 1.0 - 0.2 * squeeze, high = 0.7 + 0.2 * squeeze;
    float tilt = 0.34 + 0.07 * sin(time * 0.21 + seed * 9.0); // we look up into the bell
    float cb = cos(tilt), sb = sin(tilt);
    vec3 light = vec3(0.0);
    float cover = 0.0;
    float px = 1.6 / (resolution.y * soft);

    // the bell: both walls of a squashed dome, hit along the view
    if (abs(q.x) < 1.15 && q.y > -0.75 && q.y < 1.15) {
        vec3 o = vec3(q.x, q.y * cb, -q.y * sb), d = vec3(0.0, sb, cb);
        vec3 scale = vec3(1.0 / wide, 1.0 / high, 1.0 / wide);
        vec3 so = o * scale, sd = d * scale;
        float a = dot(sd, sd), b = dot(so, sd), c = dot(so, so) - 1.0;
        float disc = b * b - a * c;
        if (disc > 0.0) {
            float root = sqrt(disc);
            for (int side = 0; side < 2; ++side) {
                float s = (-b + (side == 0 ? root : -root)) / a;
                vec3 hit = o + d * s;
                float around = atan(hit.x, hit.z);
                // scalloped margin that curls inwards during the stroke
                float margin = -0.03 + 0.035 * abs(sin(around * 8.0)) + 0.05 * squeeze;
                float inside = smoothstep(margin - 0.015, margin + 0.015, hit.y);
                if (inside <= 0.0)
                    continue;
                vec3 n = normalize(hit * scale * scale);
                float facing = abs(dot(n, d));
                float glancing = pow(1.0 - facing, 2.2);
                float near_ = side == 0 ? 0.55 : 1.0; // the far wall is dimmer
                float v = clamp(1.0 - hit.y / high, 0.0, 1.0); // 0 crown, 1 margin
                float canal = smoothstep(0.94, 1.0, abs(cos(around * 8.0 + 0.25 * sin(v * 9.0 + seed)))) * smoothstep(0.25, 0.8, v);
                float grain = 0.75 + 0.5 * vnoise(vec2(around * 11.0, v * 14.0) + seed * 20.0);
                float rim = exp(-wSq((hit.y - margin - 0.025) * 26.0));
                float level = (0.05 + 0.75 * glancing + 0.16 * canal + 0.55 * rim) * grain;
                light += tint * level * near_ * inside;
                light += vec3(0.8, 0.9, 1.0) * pow(max(dot(n, normalize(vec3(-0.4, 0.75, 0.45))), 0.0), 24.0) * 0.18 * inside * near_;
                cover += (0.06 + 0.3 * glancing) * inside;
            }
        }
        // four horseshoe glands under the crown
        for (int i = 0; i < 4; ++i) {
            float turn = float(i) * 1.5708 + seed * 6.0 + time * 0.05;
            vec3 at = vec3(sin(turn) * 0.3 * wide, high * 0.5, cos(turn) * 0.3 * wide);
            vec2 e = q - vec2(at.x, at.y * cb + at.z * sb);
            e.y /= max(0.4, abs(sb) + 0.3);
            float ring = exp(-wSq((length(e) - 0.15 * wide) * 24.0)) * smoothstep(-0.12, 0.06, e.y * cos(turn) + 0.07);
            light += mix(tint, vec3(1.0, 0.75, 0.9), 0.55) * ring * 0.42 * (0.65 + 0.35 * cos(turn));
        }
    }

    float rimY = -0.02 * cb;
    // fine threads round the margin
    float below = rimY - q.y;
    if (below > -0.35 && below < 2.4 && abs(q.x) < 1.5) {
        for (int i = 0; i < 18; ++i) {
            float fi = float(i);
            float a = (fi + 0.5 * hash11(fi + seed * 7.0)) / 18.0 * 6.2832;
            vec2 root = vec2(sin(a) * wide * 0.97, rimY + cos(a) * wide * sb * 0.92);
            float down = root.y - q.y;
            float reach = 1.2 + 1.1 * hash11(fi * 3.0 + seed);
            if (down < 0.0 || down > reach)
                continue;
            float t = down / reach;
            // each thread follows the stroke a little later the lower it is
            float lag = stroke(phase - down * 0.28);
            float x = root.x * (1.0 - 0.28 * lag * smoothstep(0.0, 0.35, t) + 0.22 * t)
                      + sin(down * 4.5 - time * 1.3 + fi * 2.1 + seed * 11.0) * 0.1 * t
                      + sin(down * 11.0 - time * 2.1 + fi) * 0.025 * t;
            float dist = abs(q.x - x);
            float width = 0.006 * (1.0 - 0.6 * t) + px;
            float line_ = exp(-dist * dist / (width * width)) * (1.0 - t) * (cos(a) > 0.0 ? 1.0 : 0.5);
            light += tint * line_ * (0.34 + 0.3 * exp(-wSq((fract(down * 3.0 - time * 0.4 + fi * 0.37) - 0.5) * 7.0)));
        }
    }
    // four frilled arms from the middle
    float armTop = high * 0.25;
    float down = armTop - q.y;
    if (down > 0.0 && down < 2.3 && abs(q.x) < 0.9) {
        for (int i = 0; i < 4; ++i) {
            float fi = float(i);
            float reach = 1.35 + 0.8 * hash11(fi + seed * 3.0);
            if (down > reach)
                continue;
            float t = down / reach;
            float x = (fi - 1.5) * 0.1 + sin(down * 2.6 - time * 0.9 + fi * 1.9 + seed * 5.0) * 0.17 * t
                      + (fi - 1.5) * 0.12 * t * (1.0 - stroke(phase - down * 0.22));
            float frill = vnoise(vec2(down * 15.0 - time * 1.1, fi * 7.0 + seed * 13.0 + step(x, q.x) * 3.0));
            float width = 0.085 * sin(3.1416 * min(1.0, t * 0.85 + 0.1)) * (0.45 + 0.9 * frill) + px;
            float dist = abs(q.x - x) / width;
            float body = 1.0 - smoothstep(0.75, 1.05, dist);
            float edge = exp(-wSq((dist - 0.85) * 4.5));
            float k = (1.0 - t * t) * smoothstep(0.0, 0.12, t);
            light += mix(tint, vec3(0.9, 0.8, 1.0), 0.25) * (body * 0.08 + edge * 0.2) * k * (0.7 + 0.6 * frill);
            cover += body * 0.07 * k;
        }
    }
    return vec4(light, clamp(cover, 0.0, 0.75));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 look = mouse - 0.5;
    float nearness = texture(tex1, uv).r;
    uv += look * vec2(-0.012, 0.008) * (nearness - 0.35) * param3;
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    vec3 col = texture(tex0, uv).rgb;
    nearness = texture(tex1, uv).r;

    // light falling from the surface, wandering slowly
    float slant = p.x - p.y * 0.22;
    float shaft = vnoise(vec2(slant * 5.0 + time * 0.03, time * 0.05)) * vnoise(vec2(slant * 13.0 - time * 0.05, 3.0 + time * 0.07));
    col += color3.rgb * shaft * shaft * (1.0 - smoothstep(0.05, 0.85, p.y)) * 2.2;
    // faint ripples of light on the reef
    vec2 f = vec2(p.x * 9.0, p.y * 16.0) + vec2(vnoise(p * 5.0 + time * 0.12), vnoise(p * 5.0 - time * 0.1)) * 2.2;
    float web = 1.0 - abs(vnoise(f + time * 0.18) - vnoise(f * 1.3 - time * 0.15)) * 3.0;
    col += col * pow(max(web, 0.0), 5.0) * smoothstep(0.45, 0.9, p.y) * smoothstep(0.15, 0.6, nearness) * 0.5;

    // jellyfish from far to near; each rises with its own stroke and enters again from below
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    for (int i = 0; i < 9; ++i) {
        float fi = float(i);
        if (fi < 9.0 - floor(9.0 * param2 + 0.5)) // fewer jellyfish: the farthest leave first
            continue;
        float order = fi / 8.0;
        float h = hash11(fi * 7.7 + 2.0), h2 = hash11(fi * 3.1 + 11.0);
        float z = mix(0.22, 0.8, order * order); // nearness
        float radius = mix(0.026, 0.13, order * order) * (0.85 + 0.3 * h);
        float rate = (0.13 + 0.06 * h2) * param1;
        float phase = time * rate + h * 5.0;
        // the stroke pushes, the water brakes: height follows the pulse
        float travel = time * rate * radius * 0.75 + radius * 0.16 * smoothstep(0.0, 0.55, fract(phase)) +
                       radius * 0.16 * (floor(phase) - phase);
        travel += floor(phase) * 0.0;
        float span = 1.0 + radius * 4.5;
        float lap = (travel + fract(fi * 0.381966 + 0.52) * span) / span; // spread evenly over the height
        float y = 1.0 + radius * 2.0 - fract(lap) * span;
        float home = fract(fi * 0.618034 + 0.12 + 0.31 * hash11(floor(lap) + fi * 9.0)) * 1.62 + 0.08;
        float x = home + sin(time * 0.045 + fi * 2.0) * 0.09;
        vec2 at = vec2(x, y) + look * vec2(-0.03, 0.02) * order * param3;
        float lean = cos(time * 0.045 + fi * 2.0) * 0.22 + (h - 0.5) * 0.3;
        vec2 q = (p - at) * vec2(1.0, -1.0) / radius;
        q = wRot(lean) * q;
        if (abs(q.x) > 2.0 || q.y > 1.4 || q.y < -2.8)
            continue;
        // near the pointer a jellyfish lights up
        float excite = exp(-dot(at - m, at - m) * 30.0) * touch;
        vec3 tint = mix(color1.rgb, color2.rgb, step(0.55, hash11(fi * 5.3 + 1.0)));
        float soft = mix(0.45, 1.0, smoothstep(0.0, 0.55, order));
        vec4 j = jelly(q, phase, h, soft, tint);
        float hidden = smoothstep(z + 0.02, z + 0.07, nearness);
        float clarity = mix(0.35, 1.0, order);
        float glow = exp(-dot(q - vec2(0.0, 0.1), q - vec2(0.0, 0.1)) * 0.9);
        vec3 shine = j.rgb * (1.15 + 0.7 * excite) * clarity + tint * glow * (0.055 + 0.11 * excite) * clarity;
        col = col * (1.0 - j.a * 0.55 * (1.0 - hidden)) + shine * (1.0 - hidden);
    }

    // marine snow in three depths
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        vec2 g = (p + look * 0.015 * fi * param3) * (46.0 - fi * 15.0) + vec2(time * (0.05 + fi * 0.03), -time * (0.12 + fi * 0.05));
        g.x += sin(g.y * 0.6 + time * 0.2 + fi) * 0.4;
        vec2 id = floor(g), e = fract(g) - 0.25 - 0.5 * hash22(id + fi * 13.0);
        float size = 0.03 + fi * 0.035;
        col += vec3(0.35, 0.65, 0.8) * (1.0 - smoothstep(size * 0.3, size, length(e))) * step(0.86, hash21(id + 4.0)) * (0.22 - fi * 0.05);
    }
    col *= 1.0 - 0.28 * dot((uv - 0.5) * 1.1, (uv - 0.5) * 1.1);
    fragColor = vec4(col, 1.0);
}
