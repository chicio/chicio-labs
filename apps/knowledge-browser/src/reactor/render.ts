import * as T from "three/webgpu";
import { reactorScene } from "./scene";
import { position, framingDistance } from "./owners";
import { warmup, sampleCount, cameraOffset, summarize } from "../benchmark/frames";

export async function render(
    canvas: HTMLCanvasElement,
    highlight: (i: number) => void,
    choose: (i: number) => void,
    report: (s: string) => void,
) {
    const bench = new URLSearchParams(location.search).has("benchmark");
    const renderer = new T.WebGPURenderer({ canvas, antialias: true });
    await renderer.init();
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const { scene, focus, spheres, streams, dispose } = reactorScene(renderer);
    const camera = new T.PerspectiveCamera(42, 1, 0.1, 80);
    const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        const scale = Math.min(devicePixelRatio, 1920 / width, 1920 / height);
        const w = bench ? 1920 : Math.max(1, Math.round(width * scale));
        const h = bench ? 1080 : Math.max(1, Math.round(height * scale));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const pointer = new T.Vector2();
    const ray = new T.Raycaster();
    function pick(event: MouseEvent) {
        const rect = canvas.getBoundingClientRect();
        pointer.set(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            1 - ((event.clientY - rect.top) / rect.height) * 2,
        );
        ray.setFromCamera(pointer, camera);
        const hit = ray.intersectObjects(spheres, false)[0];
        return hit ? spheres.findIndex((ball) => ball === hit.object) : -1;
    }
    function hover(event: PointerEvent) {
        if (event.pointerType === "touch") {
            return;
        }
        const i = pick(event);
        highlight(i);
        canvas.style.cursor = i < 0 ? "default" : "pointer";
    }
    const leave = () => highlight(-1);
    function click(event: MouseEvent) {
        choose(pick(event));
    }
    canvas.addEventListener("pointermove", hover);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("click", click);
    let frame = 0,
        last = 0,
        request = 0,
        selected = -1,
        active = -1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const samples: number[] = [];
    const target = new T.Vector3();
    const backend = "isWebGPUBackend" in renderer.backend ? "WebGPU" : "WebGL 2";
    function draw(now: number) {
        if (bench && document.hidden) {
            samples.length = 0;
            frame = 0;
            request = requestAnimationFrame(draw);
            return;
        }
        const elapsed = Math.min(100, now - last);
        const time = bench ? frame / 60 : reduced.matches ? 0 : now / 1000;
        const distance = framingDistance(camera.aspect);
        if (bench) {
            const offset = cameraOffset(frame);
            camera.position.set(offset.x, 0, distance + offset.z);
            camera.lookAt(0, 0, 0);
            if (frame > warmup) {
                samples.push(now - last);
            }
            if (samples.length === sampleCount) {
                const { fps, p95 } = summarize(samples);
                report(backend + " · 1920 × 1080 · " + fps.toFixed(1) + " FPS · p95 " + p95.toFixed(1) + " ms");
                return;
            }
        } else {
            const { x, y } = position(selected);
            target.set(selected < 0 ? 0 : x * 0.75, selected < 0 ? 0 : y * 0.75, distance * (selected < 0 ? 1 : 0.74));
            camera.position.lerp(target, reduced.matches || frame === 0 ? 1 : 1 - Math.exp(-elapsed * 0.008));
        }
        streams.forEach((s, i) => {
            s.rotation.y = Math.sin(time * 0.4 + i * 0.13) * 0.45;
        });
        focus.visible = active >= 0;
        const { x, y } = position(active);
        focus.position.set(x, y, 0.23);
        renderer.render(scene, camera);
        if (frame === 0) {
            canvas.dataset.renderer = backend;
        }
        frame++;
        last = now;
        request = requestAnimationFrame(draw);
    }
    request = requestAnimationFrame(draw);
    return {
        update: (selection: number, preview: number) => {
            selected = selection;
            active = preview >= 0 ? preview : selection;
        },
        dispose: () => {
            cancelAnimationFrame(request);
            observer.disconnect();
            canvas.removeEventListener("pointermove", hover);
            canvas.removeEventListener("pointerleave", leave);
            canvas.removeEventListener("click", click);
            dispose();
            renderer.dispose();
        },
    };
}
