import { it, expect } from "vitest";
import { cameraOffset, sampleCount, summarize } from "./frames";

it("reports mean throughput and nearest rank p95 independently of outliers", () => {
    expect(summarize([30, ...Array(18).fill(10), 20])).toEqual({ fps: 20000 / 230, p95: 20 });
});
it("repeats a camera sweep independent of display refresh rate", () => {
    expect(cameraOffset(0)).toEqual({ x: 0, z: 0 });
    expect(cameraOffset(sampleCount).x).toBeCloseTo(0);
    expect(cameraOffset(sampleCount / 4).x).toBeCloseTo(1.75);
    expect(cameraOffset(sampleCount / 2).z).toBeCloseTo(-1.2);
});
