#version 440
layout(location = 0) in vec2 uv;
layout(location = 1) in vec4 tint;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float time;
    vec2 unused;
    vec4 fx[6];
};
layout(binding = 1) uniform sampler2D picture;
layout(binding = 2) uniform sampler2D mask;

// Built-in approximations of the effects of Wallpaper Engine scenes. Types:
// 1 scroll, 2 shake, 3 waves, 4 sway, 5 pulse
void main() {
    vec2 p = uv;
    float factor = 1.0;
    for (int i = 0; i < 3; ++i) {
        vec4 head = fx[2 * i], tail = fx[2 * i + 1];
        int type = int(head.x + 0.5);
        if (type == 0)
            continue;
        float strength = head.y > 0.5 ? dot(texture(mask, uv).rgb, vec3(0.333)) : 1.0;
        if (type == 1) {
            p += vec2(head.z, head.w) * time * strength;
        } else if (type == 2) {
            p += strength * head.z * vec2(sin(time * head.w * 1.7), cos(time * head.w * 1.3));
        } else if (type == 3) {
            vec2 d = vec2(cos(tail.y), sin(tail.y));
            p += strength * head.z * vec2(-d.y, d.x) * sin(dot(uv, d) * tail.x + time * head.w);
        } else if (type == 4) {
            p.x += strength * head.z * sin(time * head.w + uv.y * tail.x * 6.0) * (1.0 - uv.y);
        } else if (type == 5) {
            factor *= 1.0 - strength * head.z * (0.5 + 0.5 * sin(time * head.w));
        }
    }
    vec4 c = texture(picture, p) * tint;
    fragColor = c * (factor * qt_Opacity);
}
