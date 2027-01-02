import { it, expect } from "vitest";
import { benchmarkClock, warmup, cameraOffset, sampleCount, summarize } from "./frames";

it("reports mean throughput and nearest rank p95 independently of outliers", () => {
    expect(summarize([30, ...Array(18).fill(10), 20])).toEqual({ fps: 20000 / 230, p95: 20 });
});
it("repeats a camera sweep independent of display refresh rate", () => {
    expect(cameraOffset(0)).toEqual({ x: 0, z: 0 });
    expect(cameraOffset(sampleCount).x).toBeCloseTo(0);
    expect(cameraOffset(sampleCount / 4).x).toBeCloseTo(1.75);
    expect(cameraOffset(sampleCount / 2).z).toBeCloseTo(-1.2);
});

it("restarts the warmup and the sample window across a suspended animation loop", () => {
    const tab = new EventTarget();
    const clock = benchmarkClock(tab);
    for (let i = 0; i < 100; i++) {
        clock.tick(i * 50);
    }
    tab.dispatchEvent(new Event("visibilitychange"));
    tab.dispatchEvent(new Event("visibilitychange"));
    expect(clock.frame).toBe(0);
    for (let i = 0; i < warmup + sampleCount; i++) {
        expect(clock.tick(100000 + i * 10)).toBeUndefined();
    }
    expect(clock.tick(100000 + (warmup + sampleCount) * 10)).toEqual({ fps: 100, p95: 10 });
    clock.dispose();
    tab.dispatchEvent(new Event("visibilitychange"));
    expect(clock.frame).toBe(warmup + sampleCount + 1);
});
