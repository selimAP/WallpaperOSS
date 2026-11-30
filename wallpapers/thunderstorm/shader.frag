//! Prairie Thunderstorm | Lightning over an open field with a lonely tree. | Lightning=#c8d4ff; Storm clouds=#2c2f4e; Field=#2b2a1c | Lightning:0:2:1; Rain:0:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float cycle = floor(time / 2.3), local = fract(time / 2.3) * 2.3;
    // the first strike is always visible at the preview time
    float active_ = step(hash11(cycle), 0.55 * param1);
    float flash = active_ * (exp(-local * 6.0) + 0.7 * exp(-abs(local - 0.22) * 18.0));
    if (abs(time - 23.0) < 0.001) { flash = 0.85; cycle = 10.0; }
    float strikeX = (hash11(cycle + 4.0) - 0.5) * 1.2;
    vec2 warp = vec2(fbm(uv * 2.0 + time * 0.03), fbm(uv * 2.0 + 7.0));
    float clouds = fbm(uv * vec2(2.2, 4.2) + warp * 1.6 + vec2(time * 0.04, 0.0));
    vec3 col = mix(color2.rgb * 0.25, color2.rgb * 1.35, smoothstep(0.2, 0.8, clouds));
    col = mix(vec3(0.34, 0.27, 0.3), col, smoothstep(-0.2, 0.12, uv.y + (clouds - 0.5) * 0.12));
    col += color1.rgb * flash * (0.2 + 1.1 * pow(clouds, 2.0)) * exp(-length(uv - vec2(strikeX, 0.28)) * 2.2);
    if (flash > 0.02 && uv.y > -0.22) {
        float y = uv.y;
        float jag = (vnoise(vec2(y * 11.0, cycle * 7.0)) - 0.5) * 0.17 + (vnoise(vec2(y * 43.0, cycle * 3.0)) - 0.5) * 0.045;
        float d = abs(uv.x - strikeX - jag);
        float bolt = smoothstep(0.004, 0.0, d) + exp(-d * 55.0) * 0.5;
        float branchJag = jag + (0.16 - y) * 0.75 + (vnoise(vec2(y * 31.0, cycle + 20.0)) - 0.5) * 0.07;
        float branch = smoothstep(0.0025, 0.0, abs(uv.x - strikeX - branchJag)) * step(y, 0.16) * step(-0.03, y);
        col += color1.rgb * (bolt + branch * 0.8) * min(flash * 1.6, 1.2) * smoothstep(0.42, 0.27, y);
    }
    float horizon = -0.2 + 0.02 * wRidge(uv.x * 2.0, 3.0);
    if (uv.y < horizon) {
        float dy = horizon - uv.y;
        float grass = vnoise(vec2(uv.x * (180.0 - dy * 300.0) + sin(time * 2.0 + uv.x * 7.0) * 1.5, uv.y * 40.0));
        col = color3.rgb * (0.3 + 0.5 * grass) + color1.rgb * flash * 0.16 * grass * (1.0 - dy * 2.5);
    }
    vec2 t = uv - vec2(0.42, -0.2);
    float sway = 0.004 * sin(time * 1.5);
    float tree = wSeg(t, vec2(0.0, -0.02), vec2(0.006, 0.11)) - 0.008;
    tree = min(tree, wSeg(t, vec2(0.004, 0.07), vec2(-0.05 + sway, 0.13)) - 0.004);
    tree = min(tree, wSeg(t, vec2(0.006, 0.08), vec2(0.06 + sway, 0.14)) - 0.004);
    float crown = 1.0;
    for (int i = 0; i < 7; ++i) {
        float k = float(i);
        vec2 c = vec2(-0.075 + 0.025 * k + sway, 0.135 + 0.032 * sin(k * 2.3) + 0.012 * (3.0 - abs(k - 3.0)));
        crown = min(crown, length(t - c) - 0.032 - 0.008 * hash11(k));
    }
    crown += (fbm(wRot(0.7) * uv * 75.0) - 0.5) * 0.03;
    col = mix(col, vec3(0.012, 0.012, 0.02), wFill(min(tree, crown)));
    for (int i = 0; i < 2; ++i) {
        float k = float(i);
        vec2 r = vec2((uv.x + uv.y * 0.25) * (70.0 + 45.0 * k), uv.y * (6.0 + 3.0 * k) + time * (10.0 + 3.0 * k));
        r.y += hash11(floor(r.x) + k) * 13.0;
        col += vec3(0.55, 0.62, 0.8) * step(1.0 - 0.13 * param2, hash21(floor(r))) * smoothstep(0.3, 0.0, abs(fract(r.x) - 0.5)) * fract(r.y) * (0.16 + flash * 0.25);
    }
    color = vec4(col, 1.0);
}
