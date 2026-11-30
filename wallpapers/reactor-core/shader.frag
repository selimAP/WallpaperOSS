//! Reactor Core | A pulsing energy core with rotating segments that react to bass. | Energy=#34e3ff; Heat=#ff5b2e; Metal=#0b1018 | Rotation:0:2.5:1; Audio sensitivity:0:2:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord) - wMouse() * 0.02;
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001) / 6.2831853 + 0.5;
    float bass = clamp((audioBand(0) + audioBand(1) + audioBand(2)) / 3.0 * param2, 0.0, 1.2);
    vec3 col = color3.rgb * (0.7 + 0.6 * vnoise(vec2(a * 90.0, r * 8.0))) * (1.25 - 0.6 * r);
    vec2 g = abs(fract(uv * 7.0) - 0.5);
    col *= 1.0 - 0.35 * smoothstep(0.46, 0.5, max(g.x, g.y));
    vec2 dir = vec2(cos(a * 6.2831853), sin(a * 6.2831853));
    float plasma = fbm(uv * 13.0 + vec2(fbm(uv * 8.0 - time * 0.5), time * 0.3));
    float core = 0.075 + 0.018 * bass;
    col = mix(col, mix(color1.rgb, vec3(1.0), pow(plasma, 2.0) * 1.8), wFill(r - core));
    float flare = vnoise(dir * 5.0 + time * 0.8) * vnoise(dir * 11.0 - time * 1.3);
    col += color1.rgb * exp(-max(r - core, 0.0) * (22.0 - 14.0 * flare - 7.0 * bass)) * 0.65 * step(core, r);
    for (int i = 0; i < 5; ++i) {
        float k = float(i);
        float radius = 0.13 + k * 0.067;
        float count = 3.0 + mod(k * 5.0, 7.0) + k;
        float spin = fract(a + time * 0.025 * param1 * (mod(k, 2.0) < 0.5 ? 1.0 : -1.0) * (3.0 - k * 0.4));
        float segment = smoothstep(0.0, 0.02, fract(spin * count) - 0.12) * smoothstep(1.0, 0.98, fract(spin * count));
        float width = 0.006 + 0.012 * step(1.5, mod(k, 3.0));
        float plate = abs(r - radius) - width;
        col = mix(col, vec3(0.1, 0.13, 0.18) + color1.rgb * 0.12 * (1.0 - k / 5.0), wFill(plate) * segment);
        col += (k == 3.0 ? color2.rgb : color1.rgb) * wFill(abs(plate) - 0.001) * segment * (0.55 + 0.35 * sin(time * 2.0 - k * 1.3) + bass * 0.5);
        float lamp = step(0.55, hash11(floor(spin * count * 4.0) + k * 17.0 + floor(time * 1.5)));
        col += color2.rgb * wFill(abs(r - radius - width - 0.008) - 0.0025) * lamp * step(0.7, fract(spin * count * 4.0)) * 0.6;
    }
    float bar = floor(a * 72.0);
    float level = audioBand(int(mod(bar, 16.0))) * param2;
    col += mix(color1.rgb, color2.rgb, level) * step(0.35, fract(a * 72.0)) * wFill(abs(r - 0.47 - level * 0.025) - level * 0.025 - 0.0015) * 0.8;
    for (int i = 0; i < 3; ++i) {
        float arc = float(i) / 3.0 + time * 0.03 * param1;
        float off = abs(fract(a - arc + 0.5) - 0.5);
        float jag = (vnoise(vec2(r * 50.0, time * 14.0 + float(i))) - 0.5) * 0.025;
        col += color1.rgb * smoothstep(0.004, 0.0, abs(off * 6.28 * r + jag)) * step(core, r) * step(r, 0.33) * (0.4 + bass);
    }
    color = vec4(col, 1.0);
}
