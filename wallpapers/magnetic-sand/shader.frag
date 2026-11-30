// Magnetic Sand: a raked garden whose lines flow around stones and the cursor.
void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float aspect = iResolution.x / iResolution.y;
    float px = 1.2 / iResolution.y;
    float density = mix(16.0, 46.0, param1);

    float flow = uv.y + 0.035 * sin(uv.x * 3.1 + time * 0.07) + 0.018 * sin(uv.x * 7.0 - time * 0.05);
    float phase = flow * density;
    vec2 light = normalize(vec2(-0.55 + 0.15 * sin(time * 0.03), 0.83));
    // brightness of a furrow: slope of the height profile towards the light
    float shade = cos(phase * 6.2831853) * light.y;

    vec3 stones[3];
    stones[0] = vec3(-0.33 * aspect, 0.2, 0.062);
    stones[1] = vec3(0.3 * aspect, -0.22, 0.085);
    stones[2] = vec3((mouse - 0.5) * vec2(aspect, 1.0), 0.03 + 0.07 * param2);

    for (int i = 0; i < 3; ++i) {
        vec2 d = uv - stones[i].xy;
        float dist = length(d);
        float r = stones[i].z;
        float reach = r + 0.17;
        float weight = smoothstep(reach + 0.012, reach - 0.012, dist);
        float ring = cos((dist - r) * density * 6.2831853) * dot(d / max(dist, 0.001), light);
        shade = mix(shade, ring, weight);
    }

    float grain = hash21(floor(fragCoord / max(1.0, iResolution.y / 540.0)));
    vec3 col = mix(color2.rgb, color1.rgb, smoothstep(-0.9, 0.55, shade));
    col += max(shade - 0.55, 0.0) * 0.22;
    col *= 0.94 + 0.11 * grain;
    col *= 0.97 + 0.06 * vnoise(uv * 3.0);

    for (int i = 0; i < 3; ++i) {
        float r = stones[i].z;
        vec2 d = uv - stones[i].xy;
        // soft shadow away from the light
        float shadow = length((d + light * r * 0.45) * vec2(0.92, 1.08));
        col *= 1.0 - 0.45 * smoothstep(r * 1.45, r * 0.7, shadow) * smoothstep(r - px, r + px, length(d));
        float wobble = (vnoise(d / r * 1.6 + float(i) * 9.0) - 0.5) * r * 0.24;
        float dist = length(d * vec2(0.94, 1.1)) + wobble;
        float mask = smoothstep(r * 0.86 + px, r * 0.86 - px, dist);
        float height = sqrt(max(1.0 - pow(dist / (r * 0.86), 2.0), 0.0));
        vec3 normal = normalize(vec3(d / r, height + 0.15));
        float lambert = max(dot(normal, normalize(vec3(light, 0.8))), 0.0);
        vec3 stone = color3.rgb * (0.35 + 1.05 * lambert) * (0.85 + 0.3 * fbm(d / r * 3.0 + float(i) * 5.0));
        col = mix(col, stone, mask);
    }

    // late afternoon light falling across the garden
    col *= 1.08 - 0.34 * smoothstep(-0.2, 1.2, dot(uv, -light) + 0.25 * fbm(uv * 1.4 + time * 0.01));
    color = vec4(col, 1.0);
}
