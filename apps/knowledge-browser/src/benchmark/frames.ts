export const warmup = 60;
export const sampleCount = 300;

export function cameraOffset(frame: number) {
    const phase = (2 * Math.PI * frame) / sampleCount;
    return { x: 1.75 * Math.sin(phase), z: 0.6 * (Math.cos(phase) - 1) };
}

export function summarize(intervals: number[]) {
    const sorted = intervals.toSorted((a, b) => a - b);
    const fps = (1000 * sorted.length) / sorted.reduce((sum, value) => sum + value, 0);
    const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1];
    return { fps, p95 };
}
