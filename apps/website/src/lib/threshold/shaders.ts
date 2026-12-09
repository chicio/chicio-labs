import { edgeRadius, maxTwist } from "./twist";

const glslFloat = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(value));

export const vertexShaderSource = `#version 300 es
out vec2 vUv;

void main() {
    vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    vUv = corner;
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * One swirl step: the rain canvas and the previous frame are both read through the polar twist (zoomed
 * in as it winds up) and the brighter of the two is kept, which leaves the trails. The twist function
 * is the one in `twist.ts`, with the same edge radius and maximum.
 */
export const swirlFragmentSource = `#version 300 es
precision highp float;

uniform sampler2D uRain;
uniform sampler2D uPrevious;
uniform vec2 uResolution;
uniform float uStrength;

in vec2 vUv;
out vec4 outColor;

const float EDGE_RADIUS = ${glslFloat(edgeRadius)};
const float MAX_TWIST = ${glslFloat(maxTwist)};
const float MAX_ZOOM = 0.6;
const float MAX_DECAY = 0.92;

float twistFactor(float radius) {
    if (radius >= EDGE_RADIUS) {
        return 0.0;
    }
    float remaining = 1.0 - radius / EDGE_RADIUS;
    return remaining * remaining;
}

vec2 swirl(vec2 uv) {
    vec2 point = (uv - 0.5) * uResolution;
    float radius = length(point) / (0.5 * length(uResolution));
    float angle = uStrength * MAX_TWIST * twistFactor(radius);
    float sine = sin(angle);
    float cosine = cos(angle);
    point = mat2(cosine, -sine, sine, cosine) * point / (1.0 + uStrength * MAX_ZOOM);
    return point / uResolution + 0.5;
}

void main() {
    vec2 source = swirl(vUv);
    vec4 rain = texture(uRain, vec2(source.x, 1.0 - source.y));
    vec3 previous = texture(uPrevious, source).rgb * MAX_DECAY * uStrength;
    outColor = vec4(max(rain.rgb * rain.a, previous), 1.0);
}
`;

export const copyFragmentSource = `#version 300 es
precision highp float;

uniform sampler2D uSource;
uniform float uCover;

in vec2 vUv;
out vec4 outColor;

void main() {
    outColor = vec4(texture(uSource, vUv).rgb * (1.0 - uCover), 1.0);
}
`;
