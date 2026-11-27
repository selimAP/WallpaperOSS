#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float time;
    float strength;
    float effect; // 1 parallax, 2 water, 3 snow, 4 rain, 5 breathe
    vec2 resolution;
    vec2 mouse;
};
layout(binding = 1) uniform sampler2D source;

float hash21(vec2 p) {
    vec2 a = fract(p * vec2(0.7548777, 0.5698403));
    float b = fract(a.x * (a.y * 37.91 + 17.23) + a.y * (a.y * 53.47 + 11.87) + a.x * a.x * 29.59);
    return fract(b * (b * 83.17 + 31.73) + a.x * 5.31 + a.y * 9.77);
}

void main() {
    vec2 uv = qt_TexCoord0;
    vec2 st = vec2(uv.x * resolution.x / max(resolution.y, 1.0), uv.y);
    int mode = int(effect + 0.5);

    if (mode == 1) {
        float zoom = 1.0 - 0.04 * strength;
        vec2 offset = vec2(mouse.x - 0.5, 0.5 - mouse.y) + 0.12 * vec2(sin(time * 0.21), cos(time * 0.17));
        uv = (uv - 0.5) * zoom + 0.5 + offset * 0.025 * strength;
    } else if (mode == 2) {
        float mask = smoothstep(0.55, 0.75, uv.y);
        uv.x += mask * strength * 0.004 * sin(uv.y * 90.0 - time * 2.0 + sin(uv.x * 11.0));
        uv.y += mask * strength * 0.0025 * sin(uv.x * 38.0 + time * 1.4);
    } else if (mode == 5) {
        float zoom = 1.0 - 0.05 * strength * (0.5 - 0.5 * cos(time * 0.25));
        uv = (uv - 0.5) * zoom + 0.5;
    }

    vec4 color = texture(source, uv);

    if (mode == 3) {
        float snow = 0.0;
        for (int i = 0; i < 4; ++i) {
            float layer = float(i);
            vec2 p = st * (9.0 + layer * 6.0);
            p.y -= time * (0.9 + layer * 0.15);
            p.x += sin(time * 0.4 + layer + p.y * 0.6) * 0.35;
            vec2 id = floor(p);
            if (hash21(id + layer * 17.0) > 0.72) {
                vec2 center = vec2(0.3) + 0.4 * vec2(hash21(id + 3.1), hash21(id + 7.7));
                snow += smoothstep(0.16 - layer * 0.02, 0.0, length(fract(p) - center)) * (0.9 - layer * 0.17);
            }
        }
        color.rgb += snow * 0.8 * strength;
    } else if (mode == 4) {
        float rain = 0.0;
        for (int i = 0; i < 3; ++i) {
            float layer = float(i);
            vec2 p = vec2(st.x + st.y * 0.12, st.y) * vec2(60.0 + layer * 45.0, 5.0 + layer * 3.0);
            p.y -= time * (9.0 + layer * 2.0);
            float column = floor(p.x);
            p.y += hash21(vec2(column, layer)) * 13.0;
            if (hash21(vec2(column, floor(p.y)) + layer) > 0.8) {
                float f = fract(p.y);
                rain += smoothstep(0.35, 0.0, abs(fract(p.x) - 0.5)) * smoothstep(0.0, 0.9, f) * smoothstep(1.0, 0.9, f) * (0.26 - layer * 0.06);
            }
        }
        color.rgb = color.rgb * (1.0 - 0.12 * min(strength, 1.0)) + vec3(0.65, 0.72, 0.85) * rain * strength;
    }

    fragColor = color * qt_Opacity;
}
