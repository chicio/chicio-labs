import { describe, expect, it } from "vitest";
import { sampleThreshold, thresholdDuration, thresholdSpans } from "./timeline";

const instants = Array.from({ length: thresholdDuration / 10 + 1 }, (_, index) => index * 10);

describe("timeline", () => {
    describe("thresholdSpans", () => {
        it.each(["in", "out"] as const)("orders the phases and covers the whole duration going %s", (direction) => {
            const spans = thresholdSpans(direction);

            expect(spans[0].start).toBe(0);
            expect(spans[spans.length - 1].end).toBe(thresholdDuration);

            for (let index = 1; index < spans.length; index++) {
                expect(spans[index].start).toBe(spans[index - 1].end);
            }

            for (const span of spans) {
                expect(span.end).toBeGreaterThan(span.start);
            }
        });

        it.each(["in", "out"] as const)(
            "totals 1.4 s, as rain 400, swirl 800 and flash 200 ms, going %s",
            (direction) => {
                const spans = thresholdSpans(direction);
                const lengths = Object.fromEntries(spans.map(({ phase, start, end }) => [phase, end - start]));

                expect(thresholdDuration).toBe(1400);
                expect(lengths).toEqual({ rain: 400, swirl: 800, flash: 200 });
            },
        );

        it("goes out through the phases of going in, reversed", () => {
            expect(thresholdSpans("in").map(({ phase }) => phase)).toEqual(["rain", "swirl", "flash"]);
            expect(thresholdSpans("out").map(({ phase }) => phase)).toEqual(["flash", "swirl", "rain"]);
        });

        it("hands out copies the caller cannot use to change the timeline", () => {
            thresholdSpans("in")[0].end = 1;

            expect(thresholdSpans("in")[0].end).toBeGreaterThan(1);
        });
    });

    describe("sampleThreshold going in", () => {
        it("starts as plain rain", () => {
            expect(sampleThreshold("in", 0)).toMatchObject({
                phase: "rain",
                swirl: 0,
                cover: 0,
                opacity: 0,
                done: false,
            });
        });

        it("ends on the black ground, fully wound, and is done", () => {
            expect(sampleThreshold("in", thresholdDuration)).toMatchObject({
                phase: "flash",
                swirl: 1,
                cover: 1,
                opacity: 1,
                done: true,
            });
        });

        it("never lowers the strength of the swirl, the cover or the opacity as time passes", () => {
            for (let index = 1; index < instants.length; index++) {
                const before = sampleThreshold("in", instants[index - 1]);
                const after = sampleThreshold("in", instants[index]);

                expect(after.swirl).toBeGreaterThanOrEqual(before.swirl);
                expect(after.cover).toBeGreaterThanOrEqual(before.cover);
                expect(after.opacity).toBeGreaterThanOrEqual(before.opacity);
            }
        });

        it("keeps strength and cover between 0 and 1", () => {
            for (const instant of instants) {
                const { swirl, cover, opacity, progress } = sampleThreshold("in", instant);

                expect(swirl).toBeGreaterThanOrEqual(0);
                expect(swirl).toBeLessThanOrEqual(1);
                expect(cover).toBeGreaterThanOrEqual(0);
                expect(cover).toBeLessThanOrEqual(1);
                expect(opacity).toBeGreaterThanOrEqual(0);
                expect(opacity).toBeLessThanOrEqual(1);
                expect(progress).toBeGreaterThanOrEqual(0);
                expect(progress).toBeLessThanOrEqual(1);
            }
        });

        it("swirls while the swirl phase plays and only covers during the flash", () => {
            const [rain, swirl, flash] = thresholdSpans("in");
            const midSwirl = sampleThreshold("in", (swirl.start + swirl.end) / 2);
            const midFlash = sampleThreshold("in", (flash.start + flash.end) / 2);

            expect(sampleThreshold("in", rain.end - 1).swirl).toBe(0);
            expect(midSwirl).toMatchObject({ phase: "swirl", progress: 0.5, swirl: 0.25, cover: 0, opacity: 1 });
            expect(midFlash).toMatchObject({ phase: "flash", progress: 0.5, swirl: 1, cover: 0.5, opacity: 1 });
        });

        it("moves to the next phase exactly when the previous one ends", () => {
            const [rain, swirl, flash] = thresholdSpans("in");

            expect(sampleThreshold("in", rain.end)).toMatchObject({ phase: "swirl", progress: 0, swirl: 0 });
            expect(sampleThreshold("in", swirl.end)).toMatchObject({ phase: "flash", progress: 0, cover: 0 });
            expect(sampleThreshold("in", flash.end)).toMatchObject({ phase: "flash", progress: 1, cover: 1 });
        });

        it("holds the ends for any time before the start or after the end", () => {
            expect(sampleThreshold("in", -500)).toEqual(sampleThreshold("in", 0));
            expect(sampleThreshold("in", thresholdDuration + 500)).toEqual(sampleThreshold("in", thresholdDuration));
        });

        it("is done only once the whole duration has played", () => {
            expect(sampleThreshold("in", thresholdDuration - 1).done).toBe(false);
            expect(sampleThreshold("in", thresholdDuration).done).toBe(true);
        });
    });

    describe("sampleThreshold going out", () => {
        it("starts on the black ground and ends as plain rain, done", () => {
            expect(sampleThreshold("out", 0)).toMatchObject({
                phase: "flash",
                swirl: 1,
                cover: 1,
                opacity: 1,
                done: false,
            });
            expect(sampleThreshold("out", thresholdDuration)).toMatchObject({
                phase: "rain",
                swirl: 0,
                cover: 0,
                opacity: 0,
                done: true,
            });
        });

        it("mirrors going in: its strength and cover at t are those of going in at the end minus t", () => {
            for (const instant of instants) {
                const out = sampleThreshold("out", instant);
                const mirrored = sampleThreshold("in", thresholdDuration - instant);

                expect(out.swirl).toBe(mirrored.swirl);
                expect(out.cover).toBe(mirrored.cover);
                expect(out.opacity).toBe(mirrored.opacity);
            }
        });

        it("never raises the strength of the swirl, the cover or the opacity as time passes", () => {
            for (let index = 1; index < instants.length; index++) {
                const before = sampleThreshold("out", instants[index - 1]);
                const after = sampleThreshold("out", instants[index]);

                expect(after.swirl).toBeLessThanOrEqual(before.swirl);
                expect(after.cover).toBeLessThanOrEqual(before.cover);
                expect(after.opacity).toBeLessThanOrEqual(before.opacity);
            }
        });

        it("reports progress in the direction it plays", () => {
            const [flash, swirl] = thresholdSpans("out");

            expect(sampleThreshold("out", flash.start).progress).toBe(0);
            expect(sampleThreshold("out", (swirl.start + swirl.end) / 2)).toMatchObject({
                phase: "swirl",
                progress: 0.5,
            });
        });

        it("plays the phases in the order the spans declare", () => {
            const phases = instants.map((instant) => sampleThreshold("out", instant).phase);
            const order = thresholdSpans("out").map(({ phase }) => phase);

            expect([...new Set(phases)]).toEqual(order);
        });
    });
});
