// Rendered circuit board (tools/scenes/circuit-city.py) with data racing along its real copper traces.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness, g: distance along a trace, b: number of the trace (lamps: 0.12)

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// The mask stores numbers, so it is read from the nearest texel of the sharpest level:
// blending two traces would invent a third one and make sparks flicker along every edge.
vec3 mask(vec2 uv) {
    vec2 size = vec2(2560.0, 1440.0);
    return texture(tex1, (floor(uv * size) + 0.5) / size, -16.0).rgb;
}

// light of the packet passing this point
float packet(vec3 aux) {
    if (aux.b < 0.17 || aux.g < 0.1)
        return 0.0;
    float along = (aux.g - 0.12) / 0.88;
    float lane = floor((aux.b - 0.2) / 0.8 * 9.0 + 0.5) / 9.0;
    float busy = step(fract(lane * 7.31 + 0.13), 0.3 + 0.45 * param1);
    // slow enough to stay fluid at 30 frames a second
    float t = fract(along * 1.0 - time * (0.07 + 0.09 * fract(lane * 3.7 + 0.2)) * param2 + lane * 5.3);
    // a bright head with a tail behind it
    float head = fract(-t);
    // soft front and a long tail
    return exp(-head * 7.0) * smoothstep(0.0, 0.07, head) * busy * step(0.001, param1);
}

// how much trace there is in the neighbourhood (a blurred level of the mask)
float traceNear(vec2 uv) {
    return texture(tex1, uv, 4.0).b;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    vec2 m = coverUv(mouse * resolution) * vec2(1.7778, 1.0);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.012, 0.008) * (nearness - 0.55);
    // most of the board has no trace near by: one blurred sample tells, and saves the work
    vec2 p = vec2(uv.x * 1.7778, uv.y);
    vec3 col = texture(tex0, uv).rgb;
    float around = traceNear(uv);
    float light = 0.0, spill = 0.0;
    vec3 aux = mask(uv);
    if (around > 0.004) {
        // four samples inside the pixel smooth the jagged edges of the exact mask
        vec2 q = fwidth(uv) * 0.3;
        light = 0.25 * (packet(mask(uv + q * vec2(1.0, 0.4))) + packet(mask(uv - q * vec2(1.0, 0.4)))
                        + packet(mask(uv + q * vec2(-0.4, 1.0))) + packet(mask(uv - q * vec2(-0.4, 1.0))));
        // glow spilling around the pulses
        for (int i = 0; i < 4; ++i) {
            float a = float(i) * 1.5708 + 0.6;
            spill += packet(mask(uv + vec2(cos(a), sin(a) * 1.78) * 0.0036));
        }
    }
    float close = exp(-dot(p - m, p - m) * 16.0) * touch;

    float hot = light * (1.0 + close * 1.5);
    vec3 ink = color2.rgb;
    col += ink * hot * 0.95 + vec3(1.0) * wSq(light) * 0.28;
    col += ink * spill * 0.12 * (1.0 + close);
    // the pointer powers up every trace around it
    float trace_ = smoothstep(0.17, 0.22, aux.b);
    col += color1.rgb * trace_ * close * 0.5;
    col += col * color1.rgb * close * 1.1;
    // lamps and chip seams breathe in their own time
    float lamp = step(aux.g, 0.06) * smoothstep(0.06, 0.1, aux.b) * (1.0 - smoothstep(0.14, 0.17, aux.b));
    float group = vnoise(floor(p * 14.0) * 3.7);
    col *= 1.0 + lamp * (0.45 * sin(time * (1.0 + group * 3.0) + group * 30.0) + close);

    fragColor = vec4(col, 1.0);
}
