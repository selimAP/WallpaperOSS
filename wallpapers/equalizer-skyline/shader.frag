// A city across the bay (tools/scenes/equalizer-skyline.py). The towers answer to the music and
// the water, built here from the rendered city, carries their light.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // g: buildings, b: number of the building

const float SHORE = 0.6825; // where the quay meets the water

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

// loudness for a position between 0 (low notes) and 1, smooth between the bands
float loudness(float t) {
    float x = clamp(t, 0.0, 1.0) * 13.0;
    int i = int(floor(x));
    return clamp(mix(audioBand(i), audioBand(i + 1), smoothstep(0.0, 1.0, fract(x))) * param1, 0.0, 1.0);
}

// the city with its lights playing; only what stands above the shore
vec3 city(vec2 uv, float bias) {
    vec3 col = texture(tex0, uv, bias).rgb;
    vec2 mask = texture(tex1, uv, bias).gb;
    float built = smoothstep(0.55, 0.9, mask.x);
    float lamp = smoothstep(0.22, 0.75, dot(col, vec3(0.3, 0.55, 0.15))) * built;
    float own = clamp((mask.y - 0.08) / 0.92, 0.0, 1.0);
    float loud = loudness(own);
    // the floors light up from the ground, like the columns of an equalizer
    float height = (SHORE - uv.y) / 0.56;
    float reach = smoothstep(0.03, -0.03, height - loud * (0.45 + 0.5 * fract(own * 7.3)));
    vec3 tint = mix(color1.rgb, color2.rgb, clamp(height * 1.5, 0.0, 1.0));
    col *= 1.0 + lamp * (loud * 0.35 - 0.12);
    col += tint * lamp * reach * loud * 0.75 * param2;
    col += tint * built * reach * loud * 0.028 * param2;
    // now and then a window goes dark or comes on
    vec2 window_ = floor(uv * vec2(420.0, 260.0));
    float turn = fract(time * 0.012 + hash21(window_));
    col *= 1.0 - lamp * step(0.93, turn) * 0.55;
    // red beacons on the masts
    float red = smoothstep(0.16, 0.4, col.r - max(col.g, col.b) * 1.5);
    col *= 1.0 - red * (1.0 - smoothstep(0.3, 0.6, sin(time * 2.1 + floor(uv.x * 40.0) * 1.7))) * 0.8;
    return col;
}

// a ferry crossing the bay with its lamps, once every few minutes in each direction
vec3 ferry(vec2 uv, float y, float speed, float start, float size) {
    float way = fract(time * speed + start);
    float x = speed > 0.0 ? mix(-0.2, 1.2, way) : mix(1.2, -0.2, 1.0 - fract(1.0 - way));
    vec2 d = vec2((uv.x - x) * 1.7778, uv.y - y) / size;
    vec3 light = vec3(0.0);
    if (abs(d.x) > 1.6 || d.y < -1.0 || d.y > 3.0)
        return light;
    for (int i = 0; i < 9; ++i) {
        vec2 e = d - vec2((float(i) - 4.0) * 0.19, -0.1 - 0.12 * step(abs(float(i) - 4.0), 2.0));
        light += vec3(1.0, 0.76, 0.45) * exp(-dot(e, e) * 260.0);
        // the same lamp drawn out downwards on the water
        float below = d.y - 0.15;
        float wobble = vnoise(vec2(d.y * 9.0 - time * 1.6, float(i))) - 0.5;
        light += vec3(1.0, 0.7, 0.38) * exp(-wSq((e.x + wobble * 0.16) * 16.0)) * step(0.0, below)
                 * exp(-below * 1.7) * smoothstep(0.35, 0.7, vnoise(vec2(float(i) * 3.0, d.y * 14.0 - time * 2.2))) * 0.4;
    }
    light += vec3(0.15, 1.0, 0.4) * exp(-dot(d - vec2(0.9, -0.2), d - vec2(0.9, -0.2)) * 240.0);
    return light;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float depth = uv.y - SHORE;
    vec3 col;
    if (depth <= 0.0) {
        col = city(uv, 0.0);
        // first stars high in the evening sky
        vec2 g = uv * vec2(1.7778, 1.0) * 90.0;
        vec2 e = fract(g) - 0.2 - 0.6 * hash22(floor(g));
        float sky = (1.0 - step(0.3, texture(tex1, uv).g)) * (1.0 - smoothstep(0.05, 0.38, uv.y));
        col += vec3(0.75, 0.82, 1.0) * exp(-dot(e, e) * 340.0) * step(0.93, hash21(floor(g) + 5.0)) * sky
               * (0.35 + 0.1 * sin(time * 1.5 + hash21(floor(g)) * 40.0));
        // haze lit by the streets, breathing with the bass
        col += mix(color1.rgb, color2.rgb, 0.55) * exp(-wSq((uv.y - SHORE + 0.05) * 11.0)) * (0.012 + 0.09 * loudness(0.05)) * param2;
    } else {
        float far_ = 1.0 / (depth + 0.045); // waves look closer together towards the far shore
        float bass = loudness(0.04);
        vec2 w = vec2(uv.x * 34.0 * (0.35 + far_ * 0.09), far_ * 6.5);
        float a = vnoise(w + vec2(time * 0.21, time * 0.55)) - 0.5;
        float b = vnoise(w * vec2(2.3, 2.1) + vec2(-time * 0.37, time * 0.9) + 17.0) - 0.5;
        float c = vnoise(w * vec2(0.45, 0.6) + vec2(time * 0.09, time * 0.2) + 41.0) - 0.5;
        float wave = a + b * 0.55 + c * 0.7;
        float stir = 1.0 + bass * 0.9;
        vec2 bend = vec2(wave * 0.0045, wave * 0.042) * (0.12 + depth * 1.6) * stir;
        // rough water draws every light into a vertical streak
        col = vec3(0.0);
        float total = 0.0;
        float spread = 0.008 + depth * 0.24;
        for (int i = 0; i < 7; ++i) {
            float k = (float(i) - 3.0) / 3.0;
            float jitter = (vnoise(vec2(uv.x * 190.0 / (1.0 + depth * 5.0), uv.y * 110.0 / (1.0 + depth * 3.0) - time * 0.9 + float(i) * 5.0)) - 0.5)
                           * (1.0 - depth * 2.0);
            vec2 at = vec2(uv.x + bend.x + jitter * 0.0016,
                           SHORE - depth * 1.22 - 0.004 + bend.y + (k + jitter * 0.6) * spread);
            at.y = min(at.y, SHORE - 0.003);
            vec3 seen = city(at, 0.6 + depth * 2.0);
            float weight = (1.2 - abs(k)) * (1.0 + 5.0 * smoothstep(0.35, 0.9, max(seen.r, max(seen.g, seen.b))));
            col += seen * weight;
            total += weight;
        }
        col /= total;
        float band = loudness(abs(uv.x - 0.55) * 1.8); // low notes in the middle of the bay
        vec3 tint = mix(color1.rgb, color2.rgb, smoothstep(0.0, 0.28, depth));
        float shimmer = smoothstep(0.55, 0.95, vnoise(vec2(uv.x * 90.0, far_ * 17.0 - time * 1.0)));
        float lights = smoothstep(0.34, 0.78, dot(col, vec3(0.33)));
        col *= 0.74 - depth * 1.35 + wave * 0.12;
        col += col * lights * (shimmer * 0.9 + band * 1.1);
        col += tint * lights * band * 0.4 * param2;
        col += tint * shimmer * band * band * 0.12 * exp(-depth * 4.5) * param2;
        col += vec3(0.004, 0.008, 0.018) * (1.0 + wave);
        col = mix(city(vec2(uv.x, SHORE - 0.002), 1.0) * 0.5, col, smoothstep(0.0, 0.006, depth));
    }
    col += ferry(uv, SHORE + 0.028, 0.0045, 0.34, 0.032);
    col += ferry(uv, SHORE + 0.105, -0.0031, 0.81, 0.055);
    col *= 1.0 - 0.3 * dot((uv - 0.5) * vec2(1.0, 0.9), (uv - 0.5) * vec2(1.0, 0.9));
    col += (hash21(fragCoord) - 0.5) / 200.0;
    fragColor = vec4(col, 1.0);
}
