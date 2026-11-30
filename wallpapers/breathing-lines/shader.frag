// Breathing Lines: a few thin contour lines on a dark ground.
float field(vec2 p) {
    float t = time * 0.012;
    float v = vnoise(p * 1.5 + vec2(t, -t * 0.7)) + 0.38 * vnoise(p * 3.1 - vec2(t * 0.8, t));
    vec2 toCursor = p - (mouse - 0.5) * vec2(iResolution.x / iResolution.y, 1.0);
    return v + 0.16 * exp(-dot(toCursor, toCursor) * 14.0);
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float pixel = 1.0 / iResolution.y;
    float lines = mix(5.0, 18.0, param1);

    float v = field(uv);
    vec2 gradient = vec2(field(uv + vec2(pixel, 0.0)) - v, field(uv + vec2(0.0, pixel)) - v);
    float breath = param2 * 0.35 * sin(time * 0.42);
    float level = v * lines + breath;
    // distance to the nearest contour in pixels
    float slope = max(length(gradient) * lines, 0.0004);
    float dist = abs(fract(level + 0.5) - 0.5) / slope;
    float index = floor(level + 0.5);
    float accent = mod(index, 4.0) < 0.5 ? 1.0 : 0.0;
    float width = max(0.6, iResolution.y / 1100.0) * (1.0 + accent * 0.5);

    vec3 col = color3.rgb * (1.12 - 0.35 * dot(uv * 0.8, uv * 0.8));
    col += color2.rgb * 0.05 * smoothstep(0.35, 1.2, v);
    float wave = 0.5 + 0.5 * sin(time * 0.42 - index * 0.55);
    vec3 ink = mix(color2.rgb, color1.rgb, accent);
    float strength = mix(0.4 + 0.25 * wave, 0.65 + 0.35 * wave, accent);
    col = mix(col, ink, smoothstep(width + 1.0, width - 0.4, dist) * strength);
    col += ink * exp(-dist * 0.22) * accent * 0.07 * wave;
    color = vec4(col, 1.0);
}
