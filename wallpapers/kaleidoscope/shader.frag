//! Living Kaleidoscope | A slowly turning mirror pattern that you steer with the cursor. | Colour one=#ff4f8b; Colour two=#ffc145; Colour three=#2ec4d6 | Segments:0:1:0.4; Speed:0:2.5:1
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float r = length(uv);
    float segments = floor(mix(5.0, 14.0, param1));
    float slice = 6.2831853 / segments;
    float a = atan(uv.y, uv.x + 0.00001) + time * 0.03 * param2;
    a = abs(mod(a, slice) - slice * 0.5);
    vec2 p = vec2(cos(a), sin(a)) * r;
    vec2 shift = (mouse - 0.5) * 1.6 + time * param2 * vec2(0.035, 0.021);
    vec2 q = p * 3.2 + shift;
    vec2 warp = vec2(fbm(q), fbm(q + 5.2));
    float n = fbm(q * 1.3 + warp * 2.2);
    vec3 col = mix(color3.rgb * 0.25, color1.rgb, smoothstep(0.3, 0.62, n));
    col = mix(col, color2.rgb, smoothstep(0.5, 0.75, warp.x));
    col = mix(col, color3.rgb, smoothstep(0.55, 0.78, warp.y) * 0.9);
    float shards = abs(fract(n * 7.0 + warp.x * 2.0) - 0.5);
    col *= 0.55 + 0.55 * smoothstep(0.02, 0.2, shards);
    col += vec3(1.0, 0.95, 0.85) * smoothstep(0.045, 0.0, shards) * 0.25;
    vec2 gem = fract(q * 2.3 + warp) - 0.5;
    col += vec3(1.0) * smoothstep(0.14, 0.0, length(gem)) * step(0.72, hash21(floor(q * 2.3 + warp))) * 0.55;
    col += color2.rgb * exp(-r * 9.0) * 0.5;
    col += vec3(0.7) * smoothstep(0.003, 0.0, abs(r - 0.2 - 0.008 * sin(time * 0.7))) * 0.3;
    col *= 1.05 - 0.75 * smoothstep(0.25, 1.0, r);
    color = vec4(col, 1.0);
}
