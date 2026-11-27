
void main() {
    vec4 color = vec4(0.0, 0.0, 0.0, 1.0);
    mainImage(color, vec2(qt_TexCoord0.x, 1.0 - qt_TexCoord0.y) * resolution);
    // Tiny dither against banding in dark gradients.
    color.rgb += (hash21(gl_FragCoord.xy) - 0.5) / 255.0;
    woss_FragColor = vec4(color.rgb, 1.0) * qt_Opacity;
}
