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
// pow() is undefined for negative values on some GPUs, so squares use this.
float wSq(float x) { return x * x; }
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

// Drawing helpers (prefixed so imported shaders cannot collide with them)
#define wPx (1.2 / resolution.y)
vec2 wUv(vec2 fragCoord) { return (fragCoord - 0.5 * resolution) / resolution.y; }
vec2 wMouse() { return (mouse - 0.5) * vec2(resolution.x / resolution.y, 1.0); }
mat2 wRot(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float wFill(float d) { return smoothstep(wPx, -wPx, d); }
float wBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float wSeg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0.0, 1.0)); }
float wOval(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
// one twinkling star per grid cell with probability `amount`
float wStars(vec2 p, float scale, float amount) {
    vec2 g = p * scale, id = floor(g);
    float h = hash21(id + scale);
    if (h > amount) return 0.0;
    float d = length(fract(g) - 0.2 - 0.6 * hash22(id));
    return smoothstep(0.1, 0.0, d) * (0.4 + 0.6 * fract(h * 97.0)) * (0.75 + 0.25 * sin(time * 1.7 + h * 400.0));
}
// jagged mountain line in 0..1
float wRidge(float x, float seed) {
    return vnoise(vec2(x, seed)) * 0.62 + vnoise(vec2(x * 2.7, seed + 3.0)) * 0.27 + vnoise(vec2(x * 7.3, seed + 7.0)) * 0.11;
}

