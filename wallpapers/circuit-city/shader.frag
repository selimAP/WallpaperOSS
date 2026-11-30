//! Circuit City | A circuit board at night with data packets racing along the traces. | Traces=#1f9d6c; Data=#ffd45c; Board=#06150f | Data traffic:0:2:1; Speed:0:2.5:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord) + (mouse - 0.5) * 0.05;
    vec3 col = color3.rgb * (0.85 + 0.3 * vnoise(uv * 60.0));
    for (int layer = 0; layer < 2; ++layer) {
        float k = float(layer);
        vec2 p = uv * (9.0 + k * 7.0) + k * 17.0;
        vec2 id = floor(p), f = fract(p) - 0.5;
        float h = hash21(id + k * 31.0);
        // quarter turn or straight piece
        float d, along;
        if (h < 0.35) { d = abs(f.y); along = p.x; }
        else if (h < 0.7) { d = abs(f.x); along = p.y; }
        else {
            vec2 c = vec2(h < 0.85 ? 0.5 : -0.5, 0.5);
            d = abs(length(f - c) - 0.5);
            along = atan(f.y - c.y, f.x - c.x) * 0.5 + id.x + id.y;
        }
        float dim = 1.0 - k * 0.55;
        col += color1.rgb * (smoothstep(0.075, 0.045, d) * 0.45 + smoothstep(0.012, 0.0, abs(d - 0.17)) * 0.18) * dim;
        float flow = fract(along * 0.31 - time * 0.45 * param2 * (0.6 + hash21(floor(id / 4.0))) + hash21(floor(id / 3.0) + 5.0));
        float packet = smoothstep(0.7, 1.0, flow) * step(hash21(floor(id / 2.0) + k), 0.5 * param1);
        col += color2.rgb * packet * (smoothstep(0.07, 0.02, d) + exp(-d * 11.0) * 0.35) * dim;
        float pad = length(f);
        if (hash21(id + 9.0) > 0.84) {
            col = mix(col, color3.rgb * 0.6, wFill((pad - 0.2) / 9.0));
            col += color1.rgb * smoothstep(0.035, 0.0, abs(pad - 0.2)) * dim;
            col += color2.rgb * smoothstep(0.08, 0.0, pad) * (0.5 + 0.5 * sin(time * 2.0 + h * 40.0)) * dim;
        }
    }
    for (int i = 0; i < 5; ++i) {
        float k = float(i);
        vec2 c = i == 0 ? vec2(0.0) : vec2(i < 3 ? -0.52 : 0.52, mod(k, 2.0) < 0.5 ? 0.24 : -0.24);
        vec2 size = i == 0 ? vec2(0.14) : vec2(0.07, 0.055);
        vec2 q = uv - c;
        float chip = wBox(q, size);
        float pins = max(wBox(q, size + 0.022), -chip);
        float pin = step(0.45, fract((abs(q.x) > size.x ? q.y : q.x) * 55.0));
        col = mix(col, vec3(0.55, 0.5, 0.35) * 0.7, wFill(pins) * pin);
        col = mix(col, vec3(0.025, 0.035, 0.04), wFill(chip));
        col += color1.rgb * smoothstep(0.004, 0.0, abs(chip + 0.015)) * 0.7;
        col += color2.rgb * exp(-max(chip, 0.0) * 28.0) * 0.12 * (0.6 + 0.4 * sin(time * 1.6 + k * 2.0)) * step(0.0, chip);
    }
    float core = wBox(wRot(0.7854) * uv, vec2(0.04));
    col += color2.rgb * (wFill(abs(core) - 0.002) + exp(-max(core, 0.0) * 45.0) * 0.25) * (0.7 + 0.3 * sin(time * 2.4));
    col *= 1.0 - 0.35 * dot(uv * 0.8, uv * 0.8);
    color = vec4(col, 1.0);
}
