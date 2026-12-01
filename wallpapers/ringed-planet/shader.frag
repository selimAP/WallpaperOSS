// A ringed gas giant traced in three dimensions; surface and rings from tools/scenes/space.py.
layout(binding = 1) uniform sampler2D tex0; // surface, longitude by latitude
layout(binding = 2) uniform sampler2D tex1; // ring profile: r light, g density, b warmth

const float INNER = 1.32, OUTER = 2.38;

// the pointer moves the camera around the planet
vec3 sunDir() { return normalize(vec3(-0.78, 0.3, 0.55)); }

float ringDensity(float radius, out vec3 tone) {
    float t = (radius - INNER) / (OUTER - INNER);
    if (t < 0.0 || t > 1.0) {
        tone = vec3(0.0);
        return 0.0;
    }
    vec3 s = texture(tex1, vec2(t, 0.5), -0.5).rgb;
    tone = mix(color2.rgb * vec3(0.82, 0.86, 0.95), color2.rgb * vec3(1.08, 0.9, 0.72), s.b) * (0.45 + 0.75 * s.r);
    return clamp(s.g, 0.0, 0.96);
}

// does the line from p towards the light hit the planet?
float planetShadow(vec3 p, vec3 l) {
    float along = dot(-p, l);
    if (along < 0.0)
        return 1.0;
    return smoothstep(0.985, 1.02, length(p + l * along));
}

vec3 starField(vec3 d) {
    vec3 col = vec3(0.0);
    vec2 s = vec2(atan(d.x, -d.z + 0.00001), asin(clamp(d.y, -1.0, 1.0)));
    for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        vec2 g = s * (70.0 + fi * 90.0) + fi * 17.0;
        vec2 id = floor(g), f = fract(g) - 0.2 - 0.6 * hash22(id + fi * 3.0);
        float h = hash21(id + fi * 11.0);
        if (h > 0.9) {
            vec3 hue = mix(vec3(0.65, 0.76, 1.0), vec3(1.0, 0.85, 0.68), fract(h * 23.0));
            float size = 0.03 + 0.09 * pow(fract(h * 71.0), 3.0);
            col += hue * exp(-dot(f, f) / (size * size)) * (0.25 + 0.9 * fract(h * 57.0))
                   * (0.88 + 0.12 * sin(time * 2.0 + h * 90.0));
        }
    }
    float band = exp(-wSq((s.y - 0.18 * sin(s.x * 1.4) - 0.12) * 3.2));
    col += vec3(0.045, 0.04, 0.075) * band * smoothstep(0.25, 0.85, fbm(s * 4.0)) * 1.5;
    return col;
}

void mainImage(out vec4 color, in vec2 fragCoord) {
    vec2 uv = wUv(fragCoord);
    float touch = smoothstep(0.004, 0.05, length(mouse - 0.5));
    float yaw = (mouse.x - 0.5) * 0.9 + 0.06 * sin(time * 0.021);
    float pitch = 0.2 - (mouse.y - 0.5) * 0.65 + 0.025 * sin(time * 0.033);
    vec3 eye = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * 5.9;
    vec3 forward = normalize(-eye);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, forward);
    vec2 screen = wRot(-0.3) * (uv - vec2(0.17, -0.01));
    vec3 d = normalize(forward * 1.75 + right * screen.x + up * screen.y);
    vec3 l = sunDir();

    vec3 col = starField(d);
    // sun glare just outside the picture
    float toSun = max(dot(d, normalize(vec3(-0.9, 0.35, -0.4))), 0.0);
    col += vec3(1.0, 0.86, 0.66) * pow(toSun, 26.0) * 0.22;

    float b = dot(eye, d);
    float near2 = dot(eye, eye) - b * b; // squared distance of the ray from the centre
    float tPlanet = 1000.0;
    if (near2 < 1.0) {
        tPlanet = -b - sqrt(1.0 - near2);
        vec3 n = eye + d * tPlanet;
        // faster rotation at the equator than towards the poles
        float turn = time * 0.012 * param1 * (1.0 - 0.25 * n.y * n.y);
        float lon = atan(n.x, n.z + 0.00001) / 6.28318 + turn;
        float lat = 0.5 - asin(clamp(n.y, -0.999, 0.999)) / 3.14159;
        // sampled without jumps at the seam
        vec2 st = vec2(fract(lon), lat);
        vec2 st2 = vec2(fract(lon + 0.5) - 0.5, lat);
        vec3 surf = texture(tex0, abs(st.x - 0.5) < 0.25 ? st : st2, -0.6).rgb;
        surf *= mix(vec3(1.0), color1.rgb * 1.35, 0.28);
        float day = dot(n, l);
        float lit = smoothstep(-0.12, 0.35, day) * max(day * 0.85 + 0.15, 0.0);
        // the rings throw their shadow on the clouds
        float shade = 1.0;
        float tr = -n.y / l.y;
        if (tr > 0.0) {
            vec3 tone;
            shade = 1.0 - 0.88 * ringDensity(length((n + l * tr).xz), tone);
        }
        float view = max(dot(n, -d), 0.0);
        vec3 body = surf * lit * shade * (0.45 + 0.65 * sqrt(view)) * 1.22;
        // light reflected by the rings onto the night side
        body += surf * color2.rgb * 0.035 * (1.0 - smoothstep(-0.1, 0.3, day)) * (1.0 - abs(n.y));
        // hazy atmosphere along the edge
        float rim = pow(1.0 - view, 3.2);
        body += vec3(0.5, 0.65, 0.95) * rim * smoothstep(-0.25, 0.5, day) * 0.85;
        body += vec3(1.0, 0.45, 0.2) * rim * exp(-wSq(day * 5.0)) * 0.35;
        col = mix(col, body, smoothstep(1.0, 0.994, near2));
    }
    // glow of the atmosphere outside the disc
    float outside = sqrt(max(near2, 0.0)) - 1.0;
    if (outside > 0.0 && b < 0.0) {
        vec3 n = normalize(eye - d * b);
        col += vec3(0.4, 0.58, 0.95) * exp(-outside * 55.0) * smoothstep(-0.35, 0.6, dot(n, l)) * 0.55;
    }

    // the rings
    float tRing = -eye.y / d.y;
    if (tRing > 0.0 && tRing < tPlanet) {
        vec3 hit = eye + d * tRing;
        float radius = length(hit.xz);
        vec3 tone;
        float dens = ringDensity(radius, tone);
        if (dens > 0.001) {
            // single particles glitter and orbit, faster further in
            float angle = atan(hit.z, hit.x + 0.00001) + time * 0.09 * param1 * pow(radius, -1.5);
            float clumps = vnoise(vec2(angle * 190.0, radius * 140.0));
            float shadow = planetShadow(hit, l);
            float sunSide = sign(l.y) == sign(eye.y) ? 1.0 : 0.45;
            float forwardScatter = pow(max(dot(d, l), 0.0), 6.0) * 1.4;
            vec3 light = tone * (0.05 + shadow * (0.95 * sunSide + forwardScatter)) * (0.86 + 0.3 * clumps);
            // the pointer sends a bright wave along the rings
            vec2 mu = wRot(-0.3) * (wUv(mouse * resolution) - vec2(0.17, -0.01));
            vec3 md = normalize(forward * 1.75 + right * mu.x + up * mu.y);
            float mt = -eye.y / md.y;
            if (touch > 0.0 && mt > 0.0) {
                float gap = radius - length((eye + md * mt).xz);
                light += tone * exp(-gap * gap * 900.0) * touch * 0.8 * shadow;
            }
            col = mix(col, light * param2, dens * clamp(param2, 0.0, 1.0));
        }
    }

    // two moons
    for (int i = 0; i < 2; ++i) {
        float fi = float(i);
        float orbit = time * (0.021 - 0.008 * fi) * param1 + 0.9 + fi * 3.4;
        float size = 0.085 - 0.04 * fi;
        vec3 at = vec3(cos(orbit) * (3.0 + fi * 0.7), 0.04 + 0.35 * fi * sin(orbit * 0.7), sin(orbit) * (3.0 + fi * 0.7));
        vec3 oc = eye - at;
        float mb = dot(oc, d), mc = dot(oc, oc) - mb * mb;
        float t = -mb - sqrt(max(size * size - mc, 0.0));
        if (mc < size * size && t < tPlanet) {
            vec3 n = (eye + d * t - at) / size;
            float rough = fbm(n.xy * 4.0 + n.z * 2.0 + fi * 7.0) * 0.7 + fbm(n.yz * 11.0) * 0.4;
            vec3 rock = vec3(0.55, 0.53, 0.5) * (0.35 + rough);
            col = mix(col, rock * max(dot(n, l), 0.015) * planetShadow(at, l), smoothstep(size * size, size * size * 0.9, mc));
        }
    }
    col = col / (1.0 + col * 0.18) * 1.1;
    color = vec4(col, 1.0);
}
