// Rendered dune sea (tools/scenes/desert-dunes.py) with wind blown sand and passing light.
layout(binding = 1) uniform sampler2D tex0; // render
layout(binding = 2) uniform sampler2D tex1; // r: nearness (0 sky)

vec2 coverUv(vec2 fragCoord) {
    vec2 uv = fragCoord / resolution;
    float ratio = resolution.x / resolution.y / (16.0 / 9.0);
    uv = (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) * 0.985 + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
}

const float HORIZON = 0.345;

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = coverUv(fragCoord);
    float nearness = texture(tex1, uv).r;
    uv += (mouse - 0.5) * vec2(-0.01, 0.006) * (nearness * nearness - 0.35);
    float depth = 1.0 - texture(tex1, uv).r; // 0 close, 1 far
    float land = smoothstep(0.001, 0.012, texture(tex1, uv).r) * smoothstep(0.001, 0.012, texture(tex1, uv - vec2(0.0, 0.004)).r);
    vec2 p = vec2(uv.x * 1.7778, uv.y);

    // air shimmering over the hot sand near the horizon
    float shimmer = exp(-wSq((uv.y - HORIZON - 0.03) / 0.045));
    vec2 q = uv;
    q.x += (vnoise(vec2(uv.y * 210.0 - time * 1.4, uv.x * 14.0)) - 0.5) * 0.0028 * shimmer * param2;
    q.y += (vnoise(vec2(uv.x * 70.0, uv.y * 130.0 - time * 1.1)) - 0.5) * 0.0015 * shimmer * param2;
    vec3 col = texture(tex0, q).rgb;

    // high haze drifting through the evening sky
    float sky = (1.0 - land) * (1.0 - smoothstep(HORIZON - 0.12, HORIZON, uv.y));
    if (sky > 0.0) {
        float veil = fbm(vec2(p.x * 1.4 - time * 0.012, p.y * 8.0 + vnoise(p * 2.0) * 1.5));
        col = mix(col, col * vec3(1.13, 1.04, 0.98) + vec3(0.04, 0.015, 0.0), smoothstep(0.45, 0.85, veil) * sky * 0.8);
    }

    // shadows of small clouds travelling over the dunes
    float far_ = 0.06 + max(uv.y - HORIZON, 0.0);
    vec2 ground = vec2((uv.x - 0.5) / far_ * 0.45, 0.35 / far_) + vec2(time * 0.028, time * 0.006);
    float cloud = smoothstep(0.42, 0.72, 0.68 * vnoise(ground * 0.85) + 0.32 * vnoise(ground * 2.3));
    col *= 1.0 + land * (0.12 - cloud * 0.36);

    // a thin veil of sand lifting from the crests, slow and soft
    float wind = param1;
    // it hangs in the sky just above any ridge: sky here, ground a little further down
    float below = 0.5 * smoothstep(0.001, 0.012, texture(tex1, uv + vec2(0.006, 0.008)).r)
                  + 0.32 * smoothstep(0.001, 0.012, texture(tex1, uv + vec2(0.017, 0.016)).r)
                  + 0.18 * smoothstep(0.001, 0.012, texture(tex1, uv + vec2(0.03, 0.026)).r);
    float edge = (1.0 - land) * below;
    if (edge > 0.004) {
        float flow = time * 0.16;
        float billow = fbm(vec2(p.x * 9.0 + flow * 3.0, p.y * 22.0 + flow * 0.5));
        float strands = vnoise(vec2(p.x * 22.0 + p.y * 14.0 + flow * 6.0, p.y * 55.0 - p.x * 8.0));
        float plume = edge * smoothstep(0.3, 0.85, billow * 0.8 + strands * 0.3);
        col = mix(col, vec3(0.82, 0.54, 0.33), clamp(plume * wind * 0.2, 0.0, 0.22));
    }

    // The sand itself is on the move: ribbons of grains creep and snake over the ground, close
    // to the surface, in the plane of the dunes.
    if (land > 0.0) {
        vec2 w = vec2((uv.x - 0.5) / far_, 1.0 / far_);
        float drift = time * 0.32 * wind;
        float bend = vnoise(w * vec2(0.7, 0.45) + vec2(drift * 0.25, time * 0.02));
        // two layers of long thin streamers sliding at their own pace
        float first = vnoise(vec2(w.x * 1.1 + w.y * 0.35 + drift * 1.6, w.y * 5.0 + bend * 5.0));
        float second = vnoise(vec2(w.x * 2.3 + w.y * 0.8 + drift * 2.5 + 17.0, w.y * 9.0 + bend * 7.0));
        float gusts = smoothstep(0.34, 0.7, vnoise(w * vec2(0.28, 0.5) + vec2(drift * 0.55, 3.0)));
        float ribbon = smoothstep(0.58, 0.86, first) * 0.75 + smoothstep(0.64, 0.9, second) * 0.55;
        // single grains sparkle inside the ribbons without flying off
        float grains = vnoise(vec2(w.x * 34.0 + drift * 55.0, w.y * 46.0));
        float near_ = smoothstep(0.08, 0.45, uv.y - HORIZON);
        ribbon *= gusts * (0.85 + 0.45 * (grains - 0.5) * near_);
        col = mix(col, col * 1.22 + vec3(0.16, 0.085, 0.035), clamp(ribbon * (0.35 + 0.4 * (1.0 - depth)), 0.0, 0.6));
        // and their faint shadow a little below
        float under = smoothstep(0.58, 0.86, vnoise(vec2(w.x * 1.1 + w.y * 0.35 + drift * 1.6, w.y * 5.0 + bend * 5.0 - 0.45)));
        col *= 1.0 - under * gusts * 0.07;
    }

    // sun glow from the right
    float glow = exp(-length((uv - vec2(1.12, HORIZON - 0.03)) * vec2(1.4, 2.2)) * 1.7);
    col += vec3(1.0, 0.5, 0.18) * glow * (0.16 + 0.04 * vnoise(vec2(time * 0.3, 8.0)));
    fragColor = vec4(col, 1.0);
}
