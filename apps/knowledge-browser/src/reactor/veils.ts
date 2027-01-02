import * as T from "three/webgpu";

// Layer translucent strips with narrow luminous creases. Vary width, curvature and
// depth along each strip rather than drawing a uniformly pitched helix.
export function veils() {
    return Array.from({ length: 11 }, (_, index) => {
        const phase = index * 2.39;
        const points: number[] = [],
            colors: number[] = [],
            indices: number[] = [];
        const steps = 100;
        const lanes = [0, 0.035, 0.15, 0.46, 0.88, 1];
        const intensity = [0, 1, 0.28, 0.09, 0.04, 0];
        for (let step = 0; step <= steps; step++) {
            const t = step / steps;
            const wave = Math.sin(t * 8 + phase);
            const center = Math.sin(9 * t - 2) * (0.3 + t) + t * t * (index - 5) * 0.8 + wave * (t + 0.14);
            const width = (0.18 + Math.sin(phase + t * 11) ** 2) * (0.3 + t);
            for (let lane = 0; lane < lanes.length; lane++) {
                const u = lanes[lane];
                points.push(
                    center + width * u * Math.cos(phase + t * 7),
                    15 * t - 7,
                    Math.cos(t * 6 + phase) + u * width * wave,
                );
                const light = intensity[lane] * (0.42 + 0.4 * Math.sin(phase + t * 12) ** 2);
                colors.push(0.23 * light, light, 0.68 * light);
                const at = step * lanes.length + lane;
                const next = at + lanes.length;
                if (step < steps && lane < lanes.length - 1) {
                    indices.push(at, next, at + 1, next, next + 1, at + 1);
                }
            }
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
        geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
        geometry.setIndex(indices);
        const material = new T.MeshBasicMaterial({
            side: T.DoubleSide,
            vertexColors: true,
            transparent: true,
            blending: T.AdditiveBlending,
            depthWrite: false,
            opacity: 0.8,
            toneMapped: false,
        });
        material.forceSinglePass = true;
        const mesh = new T.Mesh(geometry, material);
        mesh.position.z = -4;
        return mesh;
    });
}
