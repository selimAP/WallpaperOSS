// A vector radar display behind glass: terrain returns, tracked contacts with trails, live read-outs.
float digit(vec2 p, float seed) { // a seven segment figure in a 1x2 box
    float value = floor(hash11(seed) * 10.0);
    float on[7];
    on[0] = value != 1.0 && value != 4.0 ? 1.0 : 0.0;
    on[1] = value != 5.0 && value != 6.0 ? 1.0 : 0.0;
    on[2] = value != 2.0 ? 1.0 : 0.0;
    on[3] = value != 1.0 && value != 4.0 && value != 7.0 ? 1.0 : 0.0;
    on[4] = value == 0.0 || value == 2.0 || value == 6.0 || value == 8.0 ? 1.0 : 0.0;
    on[5] = value != 1.0 && value != 2.0 && value != 3.0 && value != 7.0 ? 1.0 : 0.0;
    on[6] = value != 0.0 && value != 1.0 && value != 7.0 ? 1.0 : 0.0;
    float d = 10.0;
    for (int i = 0; i < 7; ++i) {
        if (on[i] < 0.5)
            continue;
        vec2 c, s;
        if (i == 0 || i == 3 || i == 6) {
            c = vec2(0.5, i == 0 ? 1.8 : i == 3 ? 0.2 : 1.0);
            s = vec2(0.28, 0.07);
        } else {
            c = vec2(i == 1 || i == 2 ? 0.86 : 0.14, i == 1 || i == 5 ? 1.4 : 0.6);
            s = vec2(0.07, 0.3);
        }
        d = min(d, wBox(p - c, s));
    }
    return d;
}

float readout(vec2 uv, vec2 at, float size, float seed, int count) {
    vec2 p = (uv - at) / size;
    float slot = floor(p.x / 1.35);
    if (slot < 0.0 || slot >= float(count) || p.y < 0.0 || p.y > 2.0)
        return 0.0;
    return smoothstep(wPx / size, -wPx / size, digit(vec2(p.x - slot * 1.35, p.y), seed + slot * 7.0));
}

// coast and mountains that reflect the beam
float land(vec2 q) {
    float h = vnoise(q * 4.2 + 3.1) * 0.62 + vnoise(q * 9.7 + 8.0) * 0.28 + vnoise(q * 21.0) * 0.14;
    return smoothstep(0.52, 0.66, h);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 cur = mix(vec2(0.2 * sin(time * 0.19), 0.18 * cos(time * 0.27)), wUv(mouse * resolution), touch);
    float R = 0.445;
    float r = length(uv), a = atan(uv.y, uv.x + 0.00001);
    float sweep = time * 0.9 * param1;
    float behind = mod(sweep - a, 6.2831853);
    vec3 ink = color1.rgb;
    vec3 col = color3.rgb * (1.25 - 0.5 * r);
    // faint rectangular grid outside the scope
    vec2 grid = abs(fract(uv * 14.0 + 0.5) - 0.5) / 14.0;
    col += ink * wFill(min(grid.x, grid.y) - 0.0003) * 0.05 * step(R + 0.03, r);

    if (r < R) {
        col = color3.rgb * 0.85 + ink * 0.012;
        float returns = land(uv);
        float edge = clamp(abs(land(uv + vec2(0.0045, 0.0045)) - returns) * 1.8, 0.0, 1.0);
        float grain = hash21(floor(vec2(a * 260.0, r * 420.0)) + floor(sweep / 6.2831853));
        float decay = exp(-behind * 0.75);
        col += ink * returns * (0.045 + decay * (0.16 + 0.42 * step(0.45, grain)));
        col += ink * edge * (0.18 + decay * 0.75);
        // beam with its afterglow and clutter near the centre
        col += ink * (exp(-behind * 2.6) * 0.3 + exp(-behind * 40.0) * 0.55);
        col += ink * step(0.86, grain) * exp(-r * 9.0) * decay * 0.55;
        col += ink * step(0.992, grain) * decay * 0.25;
        // range rings and bearing lines
        col += ink * wFill(abs(fract(r / R * 5.0 + 0.5) - 0.5) * R / 5.0 - 0.0006) * 0.3;
        float spoke = abs(fract(a / 0.5235988 + 0.5) - 0.5) * 0.5235988 * r;
        col += ink * wFill(spoke - 0.0004) * 0.18 * step(0.03, r);
        col += ink * wFill(abs(r - R * 0.9) - 0.007) * step(0.72, fract(a * 28.648)) * 0.35;
        for (int i = 1; i < 5; ++i)
            col += ink * readout(uv, vec2(0.006, R * float(i) / 5.0 + 0.004), 0.0055, float(i) * 37.0, 2) * 0.75;
        // contacts: each leaves the trail of its last positions
        for (int i = 0; i < 12; ++i) {
            float k = float(i);
            if (k >= 6.0 * param2)
                break;
            float speed = (hash11(k + 2.0) - 0.5) * 0.05;
            float dist = 0.08 + 0.31 * hash11(k + 5.0);
            float orbit = hash11(k) * 6.2831853 + time * speed;
            vec2 c = vec2(cos(orbit), sin(orbit)) * dist;
            float age = mod(sweep - atan(c.y, c.x + 0.00001), 6.2831853);
            // the blip is where the beam saw it last
            float seenAt = orbit - speed * age / (0.9 * max(param1, 0.05));
            c = vec2(cos(seenAt), sin(seenAt)) * dist;
            float fade = exp(-age * 0.45);
            vec3 tint = k < 3.0 ? color2.rgb : ink;
            float d = length(uv - c);
            if (d < 0.13) {
                col += tint * (wFill(d - 0.0055) + exp(-d * 120.0) * 0.55) * (0.25 + fade);
                for (int j = 1; j < 6; ++j) {
                    float past = seenAt - speed * float(j) * 3.0;
                    col += tint * wFill(length(uv - vec2(cos(past), sin(past)) * dist) - 0.0022) * (1.0 - float(j) / 6.0) * 0.7;
                }
                if (k < 3.0) {
                    vec2 q = uv - c;
                    float box_ = abs(wBox(q, vec2(0.019))) - 0.0009;
                    col += tint * wFill(box_) * step(0.009, min(abs(q.x), abs(q.y))) * (0.4 + fade);
                    vec2 tag = c + vec2(0.045, 0.03);
                    col += tint * wFill(wSeg(uv, c + vec2(0.02, 0.016), tag) - 0.0005) * 0.6;
                    col += tint * readout(uv, tag, 0.0065, k * 91.0, 4) * (0.5 + 0.5 * fade);
                    col += tint * readout(uv, tag - vec2(0.0, 0.019), 0.0055, k * 13.0 + floor(time * 0.7), 5) * 0.55;
                }
            }
        }
        // cursor with range and bearing, lighting up what lies under it
        float cd = length(uv - cur);
        col += ink * (returns * 0.5 + edge * 0.6 + 0.06) * exp(-cd * cd * 120.0) * (0.5 + touch);
        col += color2.rgb * wFill(abs(cd - 0.026) - 0.0008) * 0.85;
        col += color2.rgb * wFill(min(abs(uv.x - cur.x), abs(uv.y - cur.y)) - 0.0004) * step(cd, 0.055) * 0.8;
        col += color2.rgb * wFill(wSeg(uv, vec2(0.0), cur) - 0.0004) * step(0.5, fract(cd * 45.0)) * 0.45;
        col += color2.rgb * readout(uv, cur + vec2(0.036, -0.04), 0.007, floor(length(cur) * 400.0), 4) * 0.9;
    }
    // bezel with degree marks
    col += ink * (wFill(abs(r - R) - 0.0016) + exp(-abs(r - R) * 55.0) * 0.22);
    float turnNo = a / 6.2831853;
    col += ink * step(0.86, fract(turnNo * 180.0)) * wFill(abs(r - R - 0.014) - 0.005 - 0.006 * step(0.94, fract(turnNo * 36.0 + 0.03))) * 0.65;
    col += ink * wFill(abs(r - R - 0.035) - 0.0006) * 0.3;
    col += color2.rgb * wFill(abs(r - R - 0.035) - 0.004) * step(abs(mod(a - sweep + 3.14159, 6.28318) - 3.14159), 0.05) * 0.9;
    // instrument panels at the sides
    for (int s = -1; s <= 1; s += 2) {
        float side = float(s);
        vec2 q = uv - vec2(side * 0.68, 0.0);
        if (abs(q.x) > 0.17 || abs(q.y) > 0.42)
            continue;
        col += ink * wFill(abs(wBox(q, vec2(0.16, 0.405))) - 0.0008) * 0.35;
        col += ink * wFill(wBox(q - vec2(-0.08, 0.385), vec2(0.07, 0.004))) * 0.7;
        for (int i = 0; i < 8; ++i) {
            float k = float(i);
            float value = vnoise(vec2(time * 0.35, k * 3.0 + side * 9.0));
            float y = 0.34 - k * 0.036;
            col += ink * readout(q, vec2(-0.135, y - 0.008), 0.0075, k * 17.0 + side + floor(time * (0.2 + 0.1 * k)), 3) * 0.7;
            float fill = wFill(wBox(q - vec2(-0.07 + value * 0.1, y), vec2(value * 0.1, 0.005)));
            col += ink * fill * step(0.35, fract((q.x + 0.07) * 90.0)) * 0.6;
            col += ink * wFill(abs(wBox(q - vec2(0.03, y), vec2(0.1, 0.008))) - 0.0004) * 0.22;
        }
        // oscilloscope and spectrum
        vec2 o = q - vec2(0.0, -0.06);
        col += ink * wFill(abs(wBox(o, vec2(0.145, 0.07))) - 0.0005) * 0.3;
        if (abs(o.x) < 0.145 && abs(o.y) < 0.07) {
            float wave = 0.035 * sin(o.x * 70.0 + time * 4.0 * side) * vnoise(vec2(o.x * 14.0 - time, side)) + 0.012 * (vnoise(vec2(o.x * 120.0 + time * 7.0, 2.0)) - 0.5);
            col += ink * exp(-wSq((o.y - wave) * 420.0)) * 0.9;
        }
        vec2 b = q - vec2(0.0, -0.27);
        if (abs(b.x) < 0.145 && b.y > -0.1 && b.y < 0.08) {
            float column = floor((b.x + 0.145) / 0.0145);
            float h = 0.012 + 0.15 * vnoise(vec2(column * 0.7 + side * 20.0, time * 1.4));
            col += mix(ink, color2.rgb, step(0.11, b.y + 0.1)) * step(b.y + 0.1, h) * step(0.2, fract((b.x + 0.145) / 0.0145)) * step(0.3, fract((b.y + 0.1) * 130.0)) * 0.55;
        }
    }
    // the glass tube: scan lines, reflection and vignette
    col *= 0.9 + 0.1 * sin(fragCoord.y * 2.0);
    col += vec3(0.5, 0.7, 0.65) * exp(-wSq((length(uv - vec2(-0.12, 0.2)) - 0.36) * 14.0)) * smoothstep(0.0, 0.3, uv.y - uv.x * 0.4) * step(r, R) * 0.035;
    col *= 1.0 - 0.45 * dot(uv * 0.7, uv * 0.7);
    color = vec4(col, 1.0);
}
