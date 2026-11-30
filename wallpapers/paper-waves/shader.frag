//! Paper Waves | Layered cut paper shaped like rolling waves with soft shadows. | Front=#12355b; Back=#9fd8cb; Sun=#ff7f50; Sky=#f6ead4 | Motion:0:2.5:1; Wave height:0.3:2:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    vec3 col = color4.rgb;
    vec2 sun = vec2(-0.38, 0.2) + (mouse - 0.5) * 0.02;
    col *= 1.0 - 0.14 * smoothstep(0.05, -0.02, length(uv - sun - vec2(0.012, -0.016)) - 0.13);
    col = mix(col, color3.rgb, wFill(length(uv - sun) - 0.13));
    col = mix(col, color3.rgb * 1.1 + 0.08, wFill(length(uv - sun) - 0.085));
    for (int i = 0; i < 7; ++i) {
        float k = float(i) / 6.0;
        float t = time * param1 * (0.18 + 0.22 * k) * (mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0);
        float x = uv.x + (mouse.x - 0.5) * 0.06 * k;
        float f = 5.5 - 2.2 * k;
        float phase = x * f + t + float(i) * 2.1;
        float shape = sin(phase + 0.55 * sin(phase)) * 0.026 + sin(x * f * 2.3 - t * 0.7 + float(i)) * 0.009;
        float height = 0.07 - 0.46 * k + shape * param2 * (0.7 + 0.8 * k);
        float shadow = smoothstep(0.045, -0.004, uv.y - height - 0.012);
        col *= 1.0 - 0.24 * shadow * step(height, uv.y);
        vec3 paper = mix(color2.rgb, color1.rgb, k);
        paper *= 0.97 + 0.06 * vnoise(uv * 190.0 + float(i) * 31.0);
        paper += 0.05 * smoothstep(0.07, 0.0, height - uv.y);
        col = mix(col, paper, wFill(uv.y - height));
        col = mix(col, vec3(1.0), wFill(abs(uv.y - height + 0.0035) - 0.0016) * 0.35);
    }
    color = vec4(col, 1.0);
}
