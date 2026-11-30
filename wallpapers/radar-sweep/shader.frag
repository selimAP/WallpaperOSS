//! Deep Scan Radar | A sweeping radar screen picking up unknown contacts. | Sweep=#39ff8e; Contacts=#ffcc4d; Screen=#02130c | Sweep speed:0.1:2.5:1; Contacts:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float r = length(uv);
    float a = atan(uv.y, uv.x + 0.00001);
    vec3 col = color3.rgb * (1.2 - 0.6 * r) + color1.rgb * 0.025 * step(0.5, fract(fragCoord.y * 0.25));
    float radius = 0.43;
    float sweep = time * 0.9 * param1;
    float behind = mod(sweep - a, 6.2831853);
    if (r < radius) {
        col += color1.rgb * exp(-behind * 1.7) * 0.35;
        col += color1.rgb * 0.1 * smoothstep(0.55, 0.75, fbm(uv * 7.0 + 3.0)) * (0.35 + exp(-behind * 0.8));
        col += color1.rgb * wFill(abs(fract(r / radius * 4.0 + 0.5) - 0.5) * radius / 4.0 - 0.0006) * 0.28;
        col += color1.rgb * wFill(min(abs(uv.x), abs(uv.y)) - 0.0006) * 0.28;
        col += color1.rgb * wFill(abs(sin(a - sweep)) * r - 0.0012) * step(cos(a - sweep), 0.0 + 2.0) * step(0.0, cos(a - sweep));
        for (int i = 0; i < 12; ++i) {
            float k = float(i);
            if (k > 6.0 * param2) break;
            float orbit = hash11(k) * 6.2831853 + time * 0.012 * (hash11(k + 2.0) - 0.5) * 6.0;
            float dist = 0.07 + 0.32 * hash11(k + 5.0);
            vec2 c = vec2(cos(orbit), sin(orbit)) * dist;
            float age = mod(sweep - atan(c.y, c.x + 0.00001), 6.2831853);
            float fade = exp(-age * 0.7);
            float d = length(uv - c);
            vec3 tint = k < 2.0 ? color2.rgb : color1.rgb;
            col += tint * (wFill(d - 0.007) + exp(-d * 70.0) * 0.5) * fade;
            if (k < 2.0)
                col += tint * wFill(abs(wBox(uv - c, vec2(0.022))) - 0.001) * fade * step(0.012, min(abs(uv.x - c.x), abs(uv.y - c.y)));
        }
    }
    col += color1.rgb * (wFill(abs(r - radius) - 0.0022) + exp(-abs(r - radius) * 50.0) * 0.2);
    float turn = a / 6.2831853;
    col += color1.rgb * step(0.88, fract(turn * 180.0)) * wFill(abs(r - radius - 0.018) - 0.007 - 0.007 * step(0.93, fract(turn * 36.0))) * 0.6;
    vec2 cur = wMouse();
    col += color2.rgb * wFill(abs(length(uv - cur) - 0.025) - 0.001) * 0.8;
    col += color2.rgb * wFill(min(abs(uv.x - cur.x), abs(uv.y - cur.y)) - 0.0005) * step(length(uv - cur), 0.05) * 0.7;
    for (int s = -1; s <= 1; s += 2) {
        vec2 q = uv - vec2(float(s) * 0.68, 0.0);
        for (int i = 0; i < 7; ++i) {
            float k = float(i);
            float len = 0.03 + 0.08 * vnoise(vec2(time * 0.4, k + float(s) * 9.0));
            col += color1.rgb * wFill(wBox(q - vec2(-0.11 + len, 0.16 - k * 0.05), vec2(len, 0.004))) * 0.35;
        }
        col += color1.rgb * wFill(abs(wBox(q, vec2(0.15, 0.22))) - 0.001) * 0.3;
    }
    color = vec4(col, 1.0);
}
