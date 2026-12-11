import { describe, it, expect } from "vitest";
import {
    CROSSFADE_SECONDS,
    FILE_MARGIN,
    MAX_RATE_DRIFT,
    MAX_ROOM_LEVEL,
    MAX_ROOM_TONE,
    MAX_SLICE_LENGTH,
    MAX_WINDOW,
    MIN_ROOM_LEVEL,
    MIN_ROOM_SECONDS,
    MIN_ROOM_TONE,
    MIN_SLICE_LENGTH,
    createRoomSlicer,
    crossfadeCurves,
    roomLevel,
    roomTone,
} from "./rain-room";
import type { RoomSlice } from "./rain-room";
import { createSeededRandom } from "./seeded-random";

const FILE_SECONDS = 34.7;

const slicesOver = (seed: number, seconds: number, duration = FILE_SECONDS, from = 0) => {
    const slicer = createRoomSlicer(createSeededRandom(seed));
    const slices: RoomSlice[] = [];

    for (let at = from; at < from + seconds; at += 1) {
        slices.push(...slicer.slicesBetween(duration, at, at + 1));
    }

    return slices;
};

describe("rain room", () => {
    describe("roomTone and roomLevel", () => {
        it("brighten and swell with the intensity, as the listening page's F3 does", () => {
            expect(roomTone(0)).toBe(5000);
            expect(roomTone(1)).toBe(16000);
            expect(roomLevel(0)).toBeCloseTo(0.85, 10);
            expect(roomLevel(1)).toBeCloseTo(1.3, 10);
            expect(MIN_ROOM_TONE).toBeCloseTo(7200, 10);
            expect(MAX_ROOM_TONE).toBe(16000);
            expect(MIN_ROOM_LEVEL).toBeCloseTo(0.94, 10);
            expect(MAX_ROOM_LEVEL).toBeCloseTo(1.3, 10);
        });
    });

    describe("crossfadeCurves", () => {
        it("keeps the power constant: the squares of the two halves add up to 1 at every point", () => {
            const { rising, falling } = crossfadeCurves();

            expect(rising).toHaveLength(64);
            expect(falling).toHaveLength(64);

            rising.forEach((value, index) => {
                expect(value * value + falling[index] * falling[index]).toBeCloseTo(1, 5);
            });
        });

        it("rises from silence to full and falls from full to silence", () => {
            const { rising, falling } = crossfadeCurves(16);

            expect(rising[0]).toBe(0);
            expect(rising[15]).toBeCloseTo(1, 10);
            expect(falling[0]).toBeCloseTo(1, 10);
            expect(falling[15]).toBeCloseTo(0, 10);
            rising.forEach((value, index) => {
                if (index > 0) {
                    expect(value).toBeGreaterThan(rising[index - 1]);
                    expect(falling[index]).toBeLessThan(falling[index - 1]);
                }
            });
        });
    });

    describe("every slice", () => {
        it("is 6 to 10 seconds long, at a rate within 1 plus or minus 0.02, and never reads past the file", () => {
            [34.7, 11, MIN_ROOM_SECONDS, 60].forEach((duration) => {
                slicesOver(1, 600, duration).forEach((slice) => {
                    expect(slice.length).toBeGreaterThanOrEqual(MIN_SLICE_LENGTH);
                    expect(slice.length).toBeLessThanOrEqual(MAX_SLICE_LENGTH);
                    expect(Math.abs(slice.rate - 1)).toBeLessThanOrEqual(MAX_RATE_DRIFT);
                    expect(slice.offset).toBeGreaterThanOrEqual(0);
                    expect(slice.offset + slice.length * slice.rate).toBeLessThanOrEqual(duration - FILE_MARGIN + 1e-9);
                });
            });
        });

        it("uses the whole range of lengths, rates and places in the file", () => {
            const slices = slicesOver(2, 3000);

            expect(Math.min(...slices.map((slice) => slice.length))).toBeLessThan(6.3);
            expect(Math.max(...slices.map((slice) => slice.length))).toBeGreaterThan(9.7);
            expect(Math.min(...slices.map((slice) => slice.rate))).toBeLessThan(0.985);
            expect(Math.max(...slices.map((slice) => slice.rate))).toBeGreaterThan(1.015);
            expect(Math.min(...slices.map((slice) => slice.offset))).toBeLessThan(2);
            expect(Math.max(...slices.map((slice) => slice.offset))).toBeGreaterThan(FILE_SECONDS - 14);
        });
    });

    describe("the sequence", () => {
        it("has no gap: each slice starts a crossfade before the last one ends", () => {
            const slices = slicesOver(3, 300);

            expect(slices.length).toBeGreaterThan(20);
            slices.slice(1).forEach((slice, index) => {
                const previous = slices[index];

                expect(slice.time).toBeCloseTo(previous.time + previous.length - CROSSFADE_SECONDS, 9);
            });
        });

        it("is the same for the same seed, and different for another", () => {
            expect(slicesOver(4, 100)).toEqual(slicesOver(4, 100));
            expect(slicesOver(4, 100)).not.toEqual(slicesOver(5, 100));
        });

        it("starts at the start of the first window", () => {
            expect(slicesOver(6, 5, FILE_SECONDS, 7)[0].time).toBe(7);
        });

        it("only hands out slices that start inside the window, in order, and each once", () => {
            const slicer = createRoomSlicer(createSeededRandom(7));
            const all: RoomSlice[] = [];

            for (let from = 0; from < 100; from += 0.3) {
                const slices = slicer.slicesBetween(FILE_SECONDS, from, from + 0.3);

                slices.forEach((slice) => {
                    expect(slice.time).toBeGreaterThanOrEqual(from);
                    expect(slice.time).toBeLessThan(from + 0.3);
                });
                all.push(...slices);
            }

            expect(all.map((slice) => slice.time)).toEqual(all.map((slice) => slice.time).sort((a, b) => a - b));
            expect(new Set(all.map((slice) => slice.time)).size).toBe(all.length);
        });

        it("covers the same slices whatever the size of the windows", () => {
            const whole = slicesOver(8, 60);
            const slicer = createRoomSlicer(createSeededRandom(8));
            const parts = [
                ...slicer.slicesBetween(FILE_SECONDS, 0, 7.3),
                ...slicer.slicesBetween(FILE_SECONDS, 7.3, 7.8),
                ...slicer.slicesBetween(FILE_SECONDS, 7.8, 17.8),
                ...slicer.slicesBetween(FILE_SECONDS, 17.8, 27.8),
                ...slicer.slicesBetween(FILE_SECONDS, 27.8, 37.8),
                ...slicer.slicesBetween(FILE_SECONDS, 37.8, 47.8),
                ...slicer.slicesBetween(FILE_SECONDS, 47.8, 57.8),
                ...slicer.slicesBetween(FILE_SECONDS, 57.8, 60),
            ];

            expect(parts).toEqual(whole);
        });

        it("skips ahead rather than catching up when the clock has run on", () => {
            const slicer = createRoomSlicer(createSeededRandom(9));
            slicer.slicesBetween(FILE_SECONDS, 0, 1);

            const slices = slicer.slicesBetween(FILE_SECONDS, 500, 501);

            expect(slices).toHaveLength(1);
            expect(slices[0].time).toBe(500);
        });

        it("covers at most 10 seconds in one call", () => {
            const slices = createRoomSlicer(createSeededRandom(10)).slicesBetween(FILE_SECONDS, 0, 1000);

            expect(slices.length).toBeGreaterThan(0);
            expect(Math.max(...slices.map((slice) => slice.time))).toBeLessThan(MAX_WINDOW);
        });

        it.each([
            ["an empty window", 5, 5],
            ["a backwards window", 5, 4],
            ["a window that is not a number", Number.NaN, 4],
            ["a window that never ends", 0, Number.POSITIVE_INFINITY],
        ])("makes none for %s, and carries on afterwards", (_, from, to) => {
            const slicer = createRoomSlicer(createSeededRandom(11));

            expect(slicer.slicesBetween(FILE_SECONDS, from, to)).toEqual([]);
            expect(slicer.slicesBetween(FILE_SECONDS, 0, 1)[0].time).toBe(0);
        });

        it.each([
            ["not a number", Number.NaN],
            ["infinite", Number.POSITIVE_INFINITY],
            ["empty", 0],
            ["too short to slice", MIN_ROOM_SECONDS - 0.01],
        ])("makes none from a file that is %s", (_, duration) => {
            expect(createRoomSlicer(createSeededRandom(12)).slicesBetween(duration, 0, 5)).toEqual([]);
        });

        it("ends at the end of the window, which is not part of it", () => {
            const slices = createRoomSlicer(() => 0).slicesBetween(FILE_SECONDS, 0, 4.5);

            expect(slices.map((slice) => slice.time)).toEqual([0]);
        });

        it("slices a file just long enough", () => {
            expect(createRoomSlicer(createSeededRandom(13)).slicesBetween(MIN_ROOM_SECONDS, 0, 1)).toHaveLength(1);
        });

        it("cannot loop forever, even on a random source that always answers 0", () => {
            const slices = createRoomSlicer(() => 0).slicesBetween(FILE_SECONDS, 0, 100);

            expect(slices.length).toBeGreaterThan(0);
            expect(slices.length).toBeLessThanOrEqual(3);
        });
    });
});
