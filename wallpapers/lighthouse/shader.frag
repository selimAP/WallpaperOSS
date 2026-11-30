//! Lighthouse Keeper | A crooked lighthouse in a storm, with a tiny figure holding a lamp. | Storm blue=#1f3a52; Foam=#c9d6df; Lamp=#ffc857 | Waves:0:2:1; Lightning:0:1:0.5
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float strike = floor(time * 0.5);
    float flash = step(1.0 - 0.3 * param2, hash11(strike)) * exp(-fract(time * 0.5) * 7.0) * (0.6 + 0.4 * sin(time * 60.0));
    float clouds = fbm(uv * vec2(2.0, 3.5) + vec2(time * 0.05, 0.0) + fbm(uv * 3.0));
    vec3 col = mix(color1.rgb * 0.35, color1.rgb * 1.35, clouds) + color2.rgb * flash * clouds * 0.8;
    vec2 lamp = vec2(0.3, 0.235);
    vec2 d = uv - lamp;
    float angle = atan(d.y, d.x);
    float beamDir = time * 0.55;
    float swing = cos(beamDir);
    float beam = smoothstep(0.17, 0.0, abs(atan(d.y, d.x * sign(swing + 0.0001)))) * exp(-length(d) * 1.3) * abs(swing);
    col += color3.rgb * beam * 0.75;
    // tower
    vec2 t = uv - vec2(0.3 + (uv.y + 0.1) * 0.04, 0.0);
    float width = mix(0.07, 0.036, clamp((t.y + 0.17) / 0.37, 0.0, 1.0));
    float tower = max(abs(t.x) - width, max(t.y - 0.2, -t.y - 0.19));
    vec3 paint = (mod(floor((t.y + 0.2) * 11.0), 2.0) < 0.5 ? color2.rgb * 0.75 : vec3(0.45, 0.13, 0.12)) * (0.55 + 0.55 * smoothstep(0.05, -0.05, t.x) + flash);
    col = mix(col, paint, wFill(tower));
    col = mix(col, vec3(0.04, 0.05, 0.07), wFill(wBox(t - vec2(0.0, 0.205), vec2(0.052, 0.006))));
    col = mix(col, color3.rgb, wFill(wBox(t - vec2(0.0, 0.234), vec2(0.026, 0.022))));
    col = mix(col, vec3(0.04, 0.05, 0.07), wFill(max(wBox(t - vec2(0.0, 0.275), vec2(0.04, 0.019)), t.y - 0.294 + abs(t.x) * 0.9)));
    col += color3.rgb * exp(-length(d) * 16.0) * 0.55;
    float rock = uv.y + 0.14 - 0.1 * wRidge(uv.x * 7.0, 5.0) + pow(abs(uv.x - 0.31) * 1.8, 2.0);
    col = mix(col, vec3(0.025, 0.035, 0.05) + color2.rgb * 0.12 * flash + color1.rgb * 0.15 * vnoise(uv * 60.0), wFill(rock));
    // keeper
    vec2 m = uv - vec2(0.19, -0.115);
    float man = min(wSeg(m, vec2(0.0), vec2(0.0, 0.025)) - 0.008, length(m - vec2(0.0, 0.043)) - 0.007);
    col = mix(col, vec3(0.005), wFill(man));
    vec2 ml = m - vec2(-0.017, 0.012);
    col += color3.rgb * (wFill(length(ml) - 0.004) + exp(-length(ml) * 55.0) * 0.5 * (0.85 + 0.15 * sin(time * 9.0)));
    for (int i = 0; i < 4; ++i) {
        float k = float(i) / 3.0;
        float base = -0.19 - k * 0.2;
        float wave = base + (0.025 + 0.025 * k) * param1 * (sin(uv.x * (9.0 - k * 4.0) + time * (1.1 + k * 0.5) + k * 7.0) + fbm(vec2(uv.x * 7.0 - time * (0.4 + k), k * 8.0)) * 1.6 - 0.8);
        float below = wave - uv.y;
        vec3 water = mix(color1.rgb * (0.85 - 0.55 * k), vec3(0.01, 0.025, 0.045), smoothstep(0.0, 0.14, below));
        float foam = smoothstep(0.035, 0.0, below) * smoothstep(0.35, 0.75, fbm(uv * vec2(24.0, 50.0) + vec2(time * (0.6 + k), 0.0)));
        water = mix(water, color2.rgb * (0.8 + flash), foam);
        col = mix(col, water, wFill(uv.y - wave));
    }
    vec2 r = vec2((uv.x + uv.y * 0.5) * 70.0, uv.y * 6.0 + time * 11.0);
    r.y += hash11(floor(r.x)) * 9.0;
    col += color2.rgb * step(0.9, hash21(floor(r))) * smoothstep(0.25, 0.0, abs(fract(r.x) - 0.5)) * fract(r.y) * 0.2;
    color = vec4(col, 1.0);
}
