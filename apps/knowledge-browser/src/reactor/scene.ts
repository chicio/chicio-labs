import * as T from "three/webgpu";
import { color as tint, normalLocal } from "three/tsl";
import { veils } from "./veils";
import { owners, position } from "./owners";
import { skyline } from "./skyline";

export function reactorScene(renderer: T.WebGPURenderer) {
    const scene = new T.Scene();
    const background = skyline();
    scene.background = background;
    // A cold sky and long luminous apertures in a dark studio create
    // bright, narrow reflections while retaining a dark glass body.
    const environment = new T.Scene();
    environment.background = new T.Color("#030914");
    const aperture = new T.BoxGeometry();
    const daylight = new T.MeshBasicMaterial({ color: new T.Color(9, 14, 19) });
    for (const [x, y, z, w, h] of [
        [0, 7, 2, 18, 0.5],
        [-5, 1.8, 1, 0.35, 5],
        [6, -2, 1, 0.25, 8],
        [0, -4, -1, 12, 0.1],
        [-1, 3, 5, 4, 0.52],
    ]) {
        const lamp = new T.Mesh(aperture, daylight);
        lamp.position.set(x, y, z);
        lamp.scale.set(w, h, 1);
        environment.add(lamp);
    }
    const generator = new T.PMREMGenerator(renderer);
    const reflections = generator.fromScene(environment);
    scene.environment = reflections.texture;
    const steel = new T.MeshStandardMaterial({ color: 0x263646, metalness: 0.93, roughness: 0.31 });
    const rim = new T.MeshStandardMaterial({ color: 0x6a8491, metalness: 0.94, roughness: 0.19 });
    function ring(radius: number, tube: number, material: T.Material) {
        return new T.Mesh(new T.TorusGeometry(radius, tube, 16, 128), material);
    }
    scene.add(ring(3, 0.19, steel), ring(3.19, 0.032, rim), ring(2.81, 0.032, rim));
    const pad = new T.BoxGeometry(0.09, 0.42, 0.29);
    const bolts = new T.InstancedMesh(pad, steel, 84);
    for (let i = 0; i < 84; i++) {
        const angle = (Math.PI * i) / 42;
        bolts.setMatrixAt(
            i,
            new T.Matrix4().makeRotationZ(-angle).setPosition(3 * Math.sin(angle), 3 * Math.cos(angle), 0.02),
        );
    }
    scene.add(bolts);
    const glass = new T.SphereGeometry(0.465, 64, 40);
    const spheres = owners.map(({ color }, i) => {
        const socket = new T.Group();
        const { x, y } = position(i);
        socket.position.set(x, y, 0);
        const collar = ring(0.543, 0.092, steel);
        const lip = ring(0.496, 0.03, rim);
        lip.position.z = 0.105;
        const ball = new T.Mesh(
            glass,
            new T.MeshPhysicalNodeMaterial({
                color,
                transmission: 0.97,
                ior: 1.55,
                roughness: 0.055,
                thickness: 0.87,
                attenuationColor: new T.Color(color),
                attenuationDistance: 0.52,
                metalness: 0,
                clearcoat: 1,
                dispersion: 0.17,
                emissive: color,
                emissiveIntensity: 0.02,
            }),
        );
        ball.position.z = 0.16;
        // Approximate focused light along the lower hemisphere in local space.
        const lower = normalLocal.y.negate().max(0);
        const facing = normalLocal.z.max(0);
        ball.material.emissiveNode = tint(color).mul(lower.pow(5).mul(facing).mul(8).add(0.022));
        socket.add(collar, lip, ball);
        scene.add(socket);
        return ball;
    });
    const focus = ring(0.662, 0.012, new T.MeshBasicMaterial({ color: 0xffffff }));
    scene.add(focus);
    const moon = new T.DirectionalLight(0xcffaff, 3.8);
    moon.position.set(-4, 7, 3);
    const fill = new T.PointLight(0x49ffce, 65);
    fill.position.set(0, -2, 1.4);
    scene.add(moon, fill);
    const streams = veils();
    scene.add(...streams);
    function dispose() {
        background.dispose();
        reflections.dispose();
        generator.dispose();
        aperture.dispose();
        daylight.dispose();
        scene.traverse((node) => {
            if (node instanceof T.Mesh) {
                node.geometry.dispose();
                node.material.dispose();
            }
        });
        bolts.dispose();
    }
    return { scene, spheres, focus, streams, dispose };
}
