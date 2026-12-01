#version 440
layout(location = 0) in vec2 position;
layout(location = 1) in vec2 texcoord;
layout(location = 2) in vec4 color;
layout(location = 0) out vec2 uv;
layout(location = 1) out vec4 tint;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float time;
    vec2 unused;
    vec4 fx[6]; // per effect: (type, uses mask, p0, p1) and (p2, p3, -, -)
};

out gl_PerVertex { vec4 gl_Position; };

void main() {
    uv = texcoord;
    tint = color;
    gl_Position = qt_Matrix * vec4(position, 0.0, 1.0);
}
