#version 440
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 woss_FragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float time;
    vec2 resolution;
    vec2 mouse;
    vec4 color1;
    vec4 color2;
    vec4 color3;
    vec4 color4;
    float param1;
    float param2;
    float param3;
    float param4;
    vec4 audio0;
    vec4 audio1;
    vec4 audio2;
    vec4 audio3;
};

// Shadertoy compatibility
#define iTime time
#define iResolution vec3(resolution, 1.0)
#define iMouse vec4(mouse * resolution, 0.0, 0.0)

// Pseudo random numbers in 0..1. No sin(), which loses precision on some GPUs.
float hash11(float p) {
    float a = fract(p * 0.7548777);
    float b = fract(a * (a * 61.73 + 29.41) + p * 0.1327);
    return fract(b * (b * 47.93 + 13.17) + a * 7.31);
}
float hash21(vec2 p) {
    vec2 a = fract(p * vec2(0.7548777, 0.5698403));
    float b = fract(a.x * (a.y * 37.91 + 17.23) + a.y * (a.y * 53.47 + 11.87) + a.x * a.x * 29.59);
    return fract(b * (b * 83.17 + 31.73) + a.x * 5.31 + a.y * 9.77);
}
vec2 hash22(vec2 p) { return vec2(hash21(p + vec2(17.31, 5.83)), hash21(p.yx + vec2(41.17, 23.59))); }
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; ++i) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return v;
}
// 16 logarithmic frequency bands, 0..1
float audioBand(int i) {
    i = clamp(i, 0, 15);
    vec4 v = i < 4 ? audio0 : i < 8 ? audio1 : i < 12 ? audio2 : audio3;
    return v[i - (i / 4) * 4];
}

