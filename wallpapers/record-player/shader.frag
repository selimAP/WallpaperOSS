//! Spinning Vinyl | A record turning on a warm wooden table, rings pulse with the music. | Label=#e8604c; Wood=#7a4a2e; Glow=#ffd9a0 | Rotation:0:2:1; Audio sensitivity:0:2:1 | audio
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float grain = fbm(vec2(uv.x * 2.0, uv.y * 28.0 + fbm(uv * 3.0) * 4.0));
    vec3 col = color2.rgb * (0.3 + 0.55 * grain);
    col += color3.rgb * exp(-length(uv - vec2(-0.7, 0.4)) * 2.0) * 0.3;
    col = mix(col, color2.rgb * 0.22, wFill(wBox(uv - vec2(0.03, 0.0), vec2(0.62, 0.43)) - 0.025));
    col = mix(col, color2.rgb * (0.45 + 0.3 * grain), wFill(wBox(uv - vec2(0.02, 0.012), vec2(0.6, 0.41)) - 0.02));
    vec2 c = uv - vec2(-0.12, 0.0);
    float d = length(c), a = atan(c.y, c.x + 0.00001);
    col *= 1.0 - 0.5 * smoothstep(0.44, 0.36, length(c - vec2(0.025, -0.02))) * wFill(0.39 - d);
    float disc = d - 0.385;
    float groove = 0.5 + 0.5 * sin(d * 900.0);
    vec3 vinyl = vec3(0.018) + vec3(0.025) * groove * step(0.15, d);
    float sheen = pow(abs(cos(a - 0.9)), 24.0) + 0.5 * pow(abs(cos(a + 0.5)), 60.0);
    vinyl += color3.rgb * sheen * (0.12 + 0.1 * groove);
    vinyl += vec3(0.04) * smoothstep(0.004, 0.0, abs(d - 0.27)) + vec3(0.04) * smoothstep(0.004, 0.0, abs(d - 0.2));
    col = mix(col, vinyl, wFill(disc));
    float spin = a + time * 1.8 * param1;
    float label = d - 0.125;
    vec3 art = color1.rgb * (0.9 + 0.1 * step(0.5, fract(d * 40.0)));
    art = mix(art, color3.rgb, step(0.62, cos(spin)) * step(0.055, d) * step(d, 0.1));
    art = mix(art, color1.rgb * 0.4, step(abs(sin(spin * 1.5)), 0.12) * step(d, 0.075));
    col = mix(col, art, wFill(label));
    col = mix(col, vec3(0.75), wFill(d - 0.011));
    float turn = fract(a / 6.2831853 + 0.5);
    float level = audioBand(int(abs(turn * 2.0 - 1.0) * 15.0)) * param2;
    col += color3.rgb * wFill(abs(d - 0.405 - level * 0.03) - 0.0018) * (0.25 + level);
    vec2 pivot = vec2(0.46, 0.25);
    float play = 0.02 * sin(time * 0.3);
    vec2 elbow = vec2(0.42 + play * 0.3, -0.03), tip = vec2(0.17 + play, -0.17);
    float arm = min(wSeg(uv, pivot, elbow), wSeg(uv, elbow, tip)) - 0.008;
    col *= 1.0 - 0.45 * wFill(min(wSeg(uv - vec2(0.025, -0.03), pivot, elbow), wSeg(uv - vec2(0.025, -0.03), elbow, tip)) - 0.012);
    col = mix(col, vec3(0.72, 0.7, 0.68), wFill(arm));
    col = mix(col, vec3(0.5, 0.48, 0.46), wFill(length(uv - pivot) - 0.055));
    col = mix(col, vec3(0.8), wFill(length(uv - pivot) - 0.02));
    col = mix(col, color1.rgb * 0.8, wFill(wBox(wRot(-0.5) * (uv - tip), vec2(0.034, 0.018)) - 0.004));
    for (int i = 0; i < 2; ++i) {
        vec2 k = uv - vec2(0.44 + float(i) * 0.1, -0.3);
        col = mix(col, vec3(0.65, 0.62, 0.6) * (0.8 + 0.3 * k.y * 20.0), wFill(length(k) - 0.032));
        col = mix(col, vec3(0.15), wFill(wSeg(k, vec2(0.0), vec2(0.0, 0.028)) - 0.003));
    }
    col *= 1.0 - 0.3 * dot(uv * 0.75, uv * 0.75);
    color = vec4(col, 1.0);
}
