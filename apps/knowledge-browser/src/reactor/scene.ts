import * as T from "three/webgpu";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { owners, position } from "./owners";
import { skyline } from "./skyline";

export function reactorScene(renderer: T.WebGPURenderer) {
    const scene = new T.Scene();
    const background = skyline();
    scene.background = background;
    const environment = new RoomEnvironment();
    environment.background = new T.Color("#172f3a");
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
            new T.MeshPhysicalMaterial({
                color,
                transmission: 0.6,
                ior: 1.55,
                roughness: 0.085,
                thickness: 0.87,
                attenuationColor: new T.Color(color),
                attenuationDistance: 0.52,
                metalness: 0,
                clearcoat: 1,
                dispersion: 0.17,
                emissive: color,
                emissiveIntensity: 0.22,
            }),
        );
        ball.position.z = 0.16;
        const glow = new T.Mesh(
            new T.SphereGeometry(0.3, 32, 20),
            new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(3) }),
        );
        glow.position.set(0, -0.14, -0.38);
        socket.add(collar, lip, ball, glow);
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
    const streams = Array.from({ length: 22 }, (_, index) => {
        const curve = new T.CatmullRomCurve3(
            Array.from({ length: 48 }, (_, k) => {
                const t = k / 47,
                    phase = t * 9 + index * 0.47;
                return new T.Vector3(
                    (0.08 + 2.25 * t) * Math.sin(phase) + 0.45 * Math.sin(t * 11),
                    t * 15 - 7,
                    Math.cos(phase),
                );
            }),
        );
        const thread = new T.Mesh(
            new T.TubeGeometry(curve, 128, index % 3 === 0 ? 0.016 : 0.092, 5, false),
            new T.MeshBasicMaterial({
                color: 0x78ffca,
                transparent: true,
                opacity: index % 3 === 0 ? 0.45 : 0.06,
                blending: T.AdditiveBlending,
                depthWrite: false,
            }),
        );
        thread.position.z = -4;
        scene.add(thread);
        return thread;
    });
    function dispose() {
        background.dispose();
        reflections.dispose();
        generator.dispose();
        environment.dispose();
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
