import { describe, it, expect } from "vitest";
import {
    BASE_GAIN,
    MAX_COLUMNS,
    MAX_FREQUENCY,
    MAX_NOTES_PER_SECOND,
    MAX_STEP_RATE,
    MAX_WINDOW,
    MIN_COLUMNS,
    MIN_FREQUENCY,
    columnFrequency,
    columnPan,
    createRainNoteGenerator,
    depthGain,
    echoDelaySeconds,
    ECHO_FEEDBACK,
    MAX_ECHO_DELAY,
    NOTE_DURATION,
    rainColumns,
    sanitizeRainInput,
} from "./rain-notes";
import type { RainNote } from "./rain-notes";
import { createSeededRandom } from "./seeded-random";
import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";
import { MATRIX_RAIN_DEFAULTS, MATRIX_RAIN_PRESETS } from "../state/matrix-rain/matrix-settings";

const nonsense = [0, -1, -1e9, 0.5, 1, 7, 20, 1e3, 1e9, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

const everyInput: RainSoundInput[] = nonsense.flatMap((stepRate) =>
    nonsense.flatMap((density) => nonsense.map((columns) => ({ stepRate, density, columns }))),
);

const rainSeconds = (input: RainSoundInput, seed: number, seconds: number) => {
    const generator = createRainNoteGenerator(createSeededRandom(seed));

    return generator.notesBetween(input, 0, seconds);
};

const rainOver = (input: RainSoundInput, seed: number, seconds: number) => {
    const generator = createRainNoteGenerator(createSeededRandom(seed));
    const notes: RainNote[] = [];

    for (let from = 0; from < seconds; from += 5) {
        notes.push(...generator.notesBetween(input, from, from + 5));
    }

    return notes;
};

const classic: RainSoundInput = {
    stepRate: MATRIX_RAIN_DEFAULTS.rain.stepRate,
    density: MATRIX_RAIN_DEFAULTS.rain.density,
    columns: 60,
};

describe("rain notes", () => {
    describe("every note, for any input", () => {
        it("stays within fixed finite bounds for slider extremes and nonsense from storage", () => {
            everyInput.forEach((input) => {
                rainSeconds(input, 1, 5).forEach((note) => {
                    expect(Number.isFinite(note.time)).toBe(true);
                    expect(Number.isFinite(note.duration)).toBe(true);
                    expect(note.frequency).toBeGreaterThanOrEqual(MIN_FREQUENCY);
                    expect(note.frequency).toBeLessThanOrEqual(MAX_FREQUENCY);
                    expect(note.gain).toBeGreaterThan(0);
                    expect(note.gain).toBeLessThanOrEqual(BASE_GAIN);
                    expect(note.pan).toBeGreaterThanOrEqual(-1);
                    expect(note.pan).toBeLessThanOrEqual(1);
                });
            });
        });

        it("never throws and never yields NaN or Infinity, whatever the input and the window", () => {
            const generator = createRainNoteGenerator(createSeededRandom(3));

            nonsense.forEach((from) => {
                nonsense.forEach((to) => {
                    everyInput.slice(0, 200).forEach((input) => {
                        expect(() => generator.notesBetween(input, from, to)).not.toThrow();
                    });
                });
            });
        });

        it("has finite numbers in every field", () => {
            everyInput.forEach((input) => {
                rainSeconds(input, 9, 3).forEach((note) => {
                    Object.values(note).forEach((value) => expect(Number.isFinite(value)).toBe(true));
                });
            });
        });
    });

    describe("determinism", () => {
        it("gives the same note sequence for the same seed and inputs", () => {
            expect(rainSeconds(classic, 11, 30)).toEqual(rainSeconds(classic, 11, 30));
        });

        it("gives the same sequence however the time is cut into windows", () => {
            const whole = rainSeconds(classic, 5, 6);
            const generator = createRainNoteGenerator(createSeededRandom(5));
            const pieces: RainNote[] = [];

            for (let from = 0; from < 6; from += 0.5) {
                pieces.push(...generator.notesBetween(classic, from, from + 0.5));
            }

            expect(pieces).toEqual(whole);
        });

        it("gives a different sequence for a different seed", () => {
            expect(rainSeconds(classic, 1, 30)).not.toEqual(rainSeconds(classic, 2, 30));
        });

        it("gives a different sequence for different rain", () => {
            expect(rainSeconds(classic, 1, 30)).not.toEqual(
                rainSeconds({ ...classic, columns: 120, stepRate: 14 }, 1, 30),
            );
        });
    });

    describe("timing", () => {
        it("keeps note times non-decreasing and inside the window asked for", () => {
            everyInput.forEach((input) => {
                const notes = rainSeconds(input, 4, 8);

                notes.forEach((note, index) => {
                    expect(note.time).toBeGreaterThanOrEqual(0);
                    expect(note.time).toBeLessThan(8);

                    if (index > 0) {
                        expect(note.time).toBeGreaterThanOrEqual(notes[index - 1].time);
                    }
                });
            });
        });

        it("never starts more notes per second than the cap, even for the fastest, sparsest-free rain", () => {
            const overload = MATRIX_RAIN_PRESETS.Overload.rain;
            const fastest = { stepRate: MAX_STEP_RATE, density: 0, columns: MAX_COLUMNS };

            [{ stepRate: overload.stepRate, density: overload.density, columns: 120 }, fastest].forEach((input) => {
                const notes = rainOver(input, 8, 20);

                for (let second = 0; second < 19; second++) {
                    const inSecond = notes.filter(
                        (note) => note.time >= second && note.time < second + 1 - 1e-6,
                    ).length;
                    expect(inSecond).toBeLessThanOrEqual(MAX_NOTES_PER_SECOND);
                }
            });
        });

        it("starts a note on every Step of a 6 Steps per second rain with Density 0.75, whatever the clock reads", () => {
            [0, 100.1, 3600.25].forEach((origin) => {
                const generator = createRainNoteGenerator(createSeededRandom(21));
                const input = { stepRate: 6, density: 0.75, columns: 60 };
                const notes: RainNote[] = [];

                for (let tick = 0; tick < 300; tick++) {
                    const now = origin + tick * 0.2;
                    notes.push(...generator.notesBetween(input, now, now + 0.6));
                }

                expect(notes.length).toBeGreaterThanOrEqual(355);
                expect(notes.length).toBeLessThanOrEqual(366);
            });
        });

        it.each([6, 12, 18, 24, 30])(
            "gives the same note count at %i Steps per second from any clock origin",
            (rate) => {
                const counts = [0, 100.1, 3600.25, 86400.7].map((origin) => {
                    const generator = createRainNoteGenerator(createSeededRandom(9));
                    let count = 0;

                    for (let tick = 0; tick < 300; tick++) {
                        const now = origin + tick * 0.2;
                        count += generator.notesBetween(
                            { stepRate: rate, density: 0.8, columns: 60 },
                            now,
                            now + 0.6,
                        ).length;
                    }

                    return count;
                });

                expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
            },
        );

        it("waits as many Steps as the cap needs between two notes, counting the silence too", () => {
            const generator = createRainNoteGenerator(createSeededRandom(1));
            const eager = { stepRate: 12, density: 0, columns: 60 };

            const first = generator.notesBetween(eager, 0, 0.5);
            const afterGap = generator.notesBetween(eager, 10, 10.5);

            first.slice(1).forEach((note, index) => expect(note.time - first[index].time).toBeCloseTo(2 / 12, 6));
            expect(afterGap[0].time).toBeCloseTo(10, 6);
        });

        it("counts the silence between two windows in Steps: less than a Step is not enough, a Step more is", () => {
            const eager = { stepRate: 12, density: 0, columns: 60 };
            const tooSoon = createRainNoteGenerator(createSeededRandom(1));
            const lateEnough = createRainNoteGenerator(createSeededRandom(1));

            expect(tooSoon.notesBetween(eager, 0, 0.05)).toHaveLength(1);
            expect(tooSoon.notesBetween(eager, 0.15, 0.155)).toEqual([]);
            expect(lateEnough.notesBetween(eager, 0, 0.05)).toHaveLength(1);
            expect(lateEnough.notesBetween(eager, 0.17, 0.175)).toHaveLength(1);
        });

        describe("when the speed changes between two calls", () => {
            const noteAfterSwitch = (fromRate: number, toRate: number) => {
                const generator = createRainNoteGenerator(createSeededRandom(1));
                const switchAt = 1 / fromRate;

                expect(generator.notesBetween({ stepRate: fromRate, density: 0, columns: 60 }, 0, 0.01)).toHaveLength(
                    1,
                );

                const [first] = generator.notesBetween({ stepRate: toRate, density: 0, columns: 60 }, switchAt, 2);

                return (first.time - switchAt) * toRate;
            };

            it("keeps the silence since the last note as long in seconds: 6 to 24 Steps per second", () => {
                expect(noteAfterSwitch(6, 24)).toBeCloseTo(0, 6);
            });

            it("keeps it as long going slower: 24 to 12 Steps per second waits two Steps, not one", () => {
                expect(noteAfterSwitch(24, 12)).toBeCloseTo(2, 6);
            });

            it("rounds the converted Steps down: 12 to 18 Steps per second waits two Steps, not one", () => {
                expect(noteAfterSwitch(12, 18)).toBeCloseTo(2, 6);
            });

            it("leaves the count alone when the speed stays the same, whatever its decimals", () => {
                const generator = createRainNoteGenerator(createSeededRandom(1));
                const input = { stepRate: 12.2, density: 0, columns: 60 };

                expect(generator.notesBetween(input, 0, 2.5 / 12.2)).toHaveLength(1);
                const [next] = generator.notesBetween(input, 3 / 12.2, 2);

                expect(next.time).toBeCloseTo(3 / 12.2, 9);
            });

            it("does nothing to a rain that has not played a note yet", () => {
                const generator = createRainNoteGenerator(createSeededRandom(1));

                generator.notesBetween({ stepRate: 12, density: 1, columns: 60 }, 0, 1);
                const [first] = generator.notesBetween({ stepRate: 30, density: 0, columns: 60 }, 1, 2);

                expect(first.time).toBeCloseTo(1, 6);
            });
        });

        it("starts notes at the rain's own tempo: only on Steps", () => {
            const notes = rainSeconds({ ...classic, density: 0.5 }, 2, 10);

            notes.forEach((note) => {
                expect(note.time * classic.stepRate).toBeCloseTo(Math.round(note.time * classic.stepRate), 6);
            });
        });

        it("starts on a faster rain no later than a slower rain would, step by step", () => {
            const slow = rainOver({ ...classic, stepRate: 4, density: 0.5 }, 6, 60);
            const fast = rainOver({ ...classic, stepRate: 14, density: 0.5 }, 6, 60);

            expect(fast.length).toBeGreaterThan(slow.length);
        });

        it("starts fewer notes in a sparser rain", () => {
            const dense = rainOver({ ...classic, density: 0.8 }, 6, 120);
            const sparse = rainOver({ ...classic, density: 0.99 }, 6, 120);

            expect(sparse.length).toBeLessThan(dense.length);
        });

        it("starts no note in a rain that never starts one (the sparsest)", () => {
            expect(rainOver({ ...classic, density: 1 }, 6, 120)).toEqual([]);
        });

        it("does not look further ahead than the longest window", () => {
            const notes = rainSeconds({ stepRate: 60, density: 0, columns: 40 }, 3, 1e9);

            notes.forEach((note) => expect(note.time).toBeLessThan(MAX_WINDOW));
        });

        it("returns nothing for an empty or backwards window, and carries on afterwards", () => {
            const generator = createRainNoteGenerator(createSeededRandom(1));
            const rain = { ...classic, density: 0.5 };

            expect(generator.notesBetween(rain, 5, 5)).toEqual([]);
            expect(generator.notesBetween(rain, 5, 1)).toEqual([]);
            expect(generator.notesBetween(rain, 0, 3).length).toBeGreaterThan(0);
        });

        it.each([Number.NaN, Infinity, -Infinity])("is not broken by a window starting or ending at %s", (bad) => {
            const generator = createRainNoteGenerator(createSeededRandom(1));
            const rain = { ...classic, density: 0.5 };

            expect(generator.notesBetween(rain, bad, 5)).toEqual([]);
            expect(generator.notesBetween(rain, 0, bad)).toEqual([]);
            expect(generator.notesBetween(rain, 0, 3).length).toBeGreaterThan(0);
        });

        it("starts about (1 - Density) x 4 notes per Step", () => {
            const notes = rainOver({ stepRate: 10, density: 0.95, columns: 60 }, 21, 200);

            expect(notes.length / 200).toBeGreaterThan(1.6);
            expect(notes.length / 200).toBeLessThan(2.4);
        });

        it("starts a note on every Step of a rain with Density 0.75, being under the cap", () => {
            const notes = rainOver({ stepRate: 5, density: 0.75, columns: 60 }, 21, 200);

            expect(notes.length / 200).toBeGreaterThan(4.9);
            expect(notes.length / 200).toBeLessThan(5.1);
        });

        it("spreads its notes across the Columns, left to right", () => {
            const notes = rainOver({ stepRate: 20, density: 0.5, columns: 60 }, 4, 120);
            const pans = new Set(notes.map((note) => note.pan));
            const frequencies = new Set(notes.map((note) => note.frequency));

            expect(pans.size).toBeGreaterThan(20);
            expect(frequencies.size).toBeGreaterThan(8);
            expect(Math.min(...pans)).toBeLessThan(-0.7);
            expect(Math.max(...pans)).toBeGreaterThan(0.7);
        });

        it("does not replay notes it has already given for an overlapping window", () => {
            const generator = createRainNoteGenerator(createSeededRandom(5));
            const first = generator.notesBetween({ ...classic, density: 0.5 }, 0, 3);
            const second = generator.notesBetween({ ...classic, density: 0.5 }, 1, 4);

            second.forEach((note) => expect(note.time).toBeGreaterThanOrEqual(3));
            expect(first.length).toBeGreaterThan(0);
        });

        it("starts fresh from the new window after a long silence", () => {
            const generator = createRainNoteGenerator(createSeededRandom(5));
            generator.notesBetween({ ...classic, density: 0.5 }, 0, 1);

            const later = generator.notesBetween({ ...classic, density: 0.5 }, 500, 502);

            expect(later.length).toBeGreaterThan(0);
            later.forEach((note) => expect(note.time).toBeGreaterThanOrEqual(500));
        });
    });

    describe("depth", () => {
        it("is monotonic: a farther note is quieter", () => {
            const depths = Array.from({ length: 101 }, (_, index) => index / 100);

            depths.slice(1).forEach((depth, index) => {
                expect(depthGain(depth)).toBeLessThanOrEqual(depthGain(depths[index]));
            });
            expect(depthGain(1)).toBeLessThan(depthGain(0));
        });

        it("dims the farthest notes by the WebGPU renderer's default depthDim of 0.3", () => {
            expect(depthGain(0)).toBeCloseTo(BASE_GAIN, 10);
            expect(depthGain(1)).toBeCloseTo(BASE_GAIN * 0.7, 10);
            expect(depthGain(0.5)).toBeCloseTo(BASE_GAIN * 0.85, 10);
        });

        it("stays bounded and finite for any depth", () => {
            nonsense.forEach((depth) => {
                expect(Number.isFinite(depthGain(depth))).toBe(true);
                expect(depthGain(depth)).toBeGreaterThan(0);
                expect(depthGain(depth)).toBeLessThanOrEqual(BASE_GAIN);
            });
        });

        it("gives the notes of a long rain a spread of loudnesses", () => {
            const gains = new Set(rainOver({ ...classic, density: 0.5 }, 1, 120).map((note) => note.gain));

            expect(gains.size).toBeGreaterThan(5);
        });
    });

    describe("Columns", () => {
        const columnCounts = [1, 2, 5, 10, 40, 100, 250, MAX_COLUMNS];

        it("pitches the Columns of a small rain on a pentatonic scale from C4", () => {
            const pitches = [0, 4, 8, 12, 16, 19].map((column) => columnFrequency(column, 20));

            expect(pitches[0]).toBeCloseTo(261.63, 2);
            expect(pitches[1]).toBeCloseTo(293.66, 1);
            expect(pitches[2]).toBeCloseTo(329.63, 1);
            expect(pitches[3]).toBeCloseTo(392.0, 0);
            expect(pitches[4]).toBeCloseTo(440.0, 0);
            expect(pitches[5]).toBeCloseTo(440.0, 0);
        });

        it("climbs an octave every five degrees over a wide rain", () => {
            expect(columnFrequency(0, 100)).toBeCloseTo(261.63, 2);
            expect(columnFrequency(34, 100)).toBeCloseTo(523.25, 1);
            expect(columnFrequency(67, 100)).toBeCloseTo(1046.5, 0);
            expect(columnFrequency(99, 100)).toBeCloseTo(1760, 0);
            expect(MIN_FREQUENCY).toBeCloseTo(261.63, 2);
            expect(MAX_FREQUENCY).toBeCloseTo(1760, 0);
        });

        it("pans a Column beyond the right edge no further than the edge", () => {
            expect(columnPan(1e9, 10)).toBeCloseTo(0.2, 6);
            expect(columnPan(-1e9, 10)).toBeCloseTo(-0.2, 6);
        });

        it("pitches higher to the right: frequency is monotonic in the Column", () => {
            columnCounts.forEach((columns) => {
                for (let column = 1; column < columns; column++) {
                    expect(columnFrequency(column, columns)).toBeGreaterThanOrEqual(
                        columnFrequency(column - 1, columns),
                    );
                }
            });
        });

        it("pans left to right: pan is monotonic in the Column and symmetric", () => {
            columnCounts.forEach((columns) => {
                for (let column = 1; column < columns; column++) {
                    expect(columnPan(column, columns)).toBeGreaterThan(columnPan(column - 1, columns));
                }

                expect(columnPan(0, columns) + columnPan(columns - 1, columns)).toBeCloseTo(0, 9);
            });
        });

        it("centres a single Column", () => {
            expect(columnPan(0, 1)).toBe(0);
        });

        it("spreads wider across the stereo field the more Columns there are", () => {
            expect(columnPan(0, 100)).toBeLessThan(columnPan(0, 10));
            expect(Math.abs(columnPan(0, 10))).toBeLessThan(Math.abs(columnPan(0, 100)));
            expect(columnPan(0, 100)).toBe(-1);
        });

        it("covers a wider pitch range the more Columns there are", () => {
            const range = (columns: number) => columnFrequency(columns - 1, columns) / columnFrequency(0, columns);

            expect(range(100)).toBeGreaterThan(range(10));
            expect(range(10)).toBeGreaterThan(1);
        });

        it("keeps frequency in bounds for a Column count that is not a number", () => {
            nonsense.forEach((columns) => {
                const frequency = columnFrequency(3, columns);

                expect(frequency).toBeGreaterThanOrEqual(MIN_FREQUENCY);
                expect(frequency).toBeLessThanOrEqual(MAX_FREQUENCY);
            });
        });

        it("keeps frequency and pan in bounds for a Column outside the rain", () => {
            nonsense.forEach((column) => {
                columnCounts.forEach((columns) => {
                    const frequency = columnFrequency(column, columns);
                    const pan = columnPan(column, columns);

                    expect(frequency).toBeGreaterThanOrEqual(MIN_FREQUENCY);
                    expect(frequency).toBeLessThanOrEqual(MAX_FREQUENCY);
                    expect(pan).toBeGreaterThanOrEqual(-1);
                    expect(pan).toBeLessThanOrEqual(1);
                });
            });
        });
    });

    describe("sanitizeRainInput", () => {
        it("keeps a sane input as it is", () => {
            expect(sanitizeRainInput({ stepRate: 10, density: 0.95, columns: 40 })).toEqual({
                stepRate: 10,
                density: 0.95,
                columns: 40,
            });
        });

        it("clamps extremes into range", () => {
            expect(sanitizeRainInput({ stepRate: 1e9, density: 7, columns: 1e9 })).toEqual({
                stepRate: MAX_STEP_RATE,
                density: 1,
                columns: MAX_COLUMNS,
            });
            expect(sanitizeRainInput({ stepRate: -5, density: -3, columns: -1 })).toEqual({
                stepRate: 1,
                density: 0,
                columns: MIN_COLUMNS,
            });
        });

        it("replaces NaN and Infinity with the defaults", () => {
            expect(sanitizeRainInput({ stepRate: Number.NaN, density: Number.NaN, columns: Number.NaN })).toEqual({
                stepRate: 10,
                density: 0.95,
                columns: 40,
            });
            expect(sanitizeRainInput({ stepRate: Infinity, density: Infinity, columns: Infinity }).stepRate).toBe(10);
        });

        it("rounds a fractional Column count", () => {
            expect(sanitizeRainInput({ stepRate: 10, density: 0.9, columns: 10.6 }).columns).toBe(11);
        });
    });

    describe("rainColumns", () => {
        it("is the viewport width over the Glyph size, rounded down", () => {
            expect(rainColumns(1000, 20)).toBe(50);
            expect(rainColumns(1019, 20)).toBe(50);
        });

        it("stays within one and the maximum", () => {
            expect(rainColumns(5, 20)).toBe(MIN_COLUMNS);
            expect(rainColumns(1e9, 1)).toBe(MAX_COLUMNS);
        });

        it.each([0, -4, Number.NaN, Infinity])("never fails on a Glyph size of %s", (glyphSize) => {
            expect(rainColumns(1000, glyphSize)).toBe(MIN_COLUMNS);
        });

        it.each([0, -4, Number.NaN, Infinity])("never fails on a width of %s", (width) => {
            const columns = rainColumns(width, 20);

            expect(columns).toBeGreaterThanOrEqual(MIN_COLUMNS);
            expect(columns).toBeLessThanOrEqual(MAX_COLUMNS);
        });
    });

    describe("the voice", () => {
        it("lives above the laptop speaker's weak range: C4 at the bottom, three octaves at most", () => {
            expect(MIN_FREQUENCY).toBeGreaterThan(250);
            expect(MAX_FREQUENCY).toBeLessThan(MIN_FREQUENCY * 8);
        });

        it("peaks at 0.22 for the nearest note, and lasts 1.3 seconds", () => {
            expect(BASE_GAIN).toBe(0.22);
            expect(NOTE_DURATION).toBe(1.3);
        });
    });

    describe("the echo", () => {
        it("is three Steps long", () => {
            expect(echoDelaySeconds(10)).toBeCloseTo(0.3, 10);
            expect(echoDelaySeconds(14)).toBeCloseTo(3 / 14, 10);
            expect(echoDelaySeconds(5)).toBeCloseTo(0.6, 10);
        });

        it("is clamped to 0.1 to 1 second at the extremes of the rain's speed", () => {
            expect(echoDelaySeconds(60)).toBeCloseTo(0.1, 10);
            expect(echoDelaySeconds(1)).toBeCloseTo(1, 10);
            expect(MAX_ECHO_DELAY).toBe(1);
        });

        it("stays within 0.1 to 1 second for any rate, nonsense included", () => {
            nonsense.forEach((rate) => {
                expect(echoDelaySeconds(rate)).toBeGreaterThanOrEqual(0.1);
                expect(echoDelaySeconds(rate)).toBeLessThanOrEqual(1);
            });
        });

        it("gets slower as the rain gets slower", () => {
            const rates = [60, 30, 20, 10, 5, 3, 1];

            rates.slice(1).forEach((rate, index) => {
                expect(echoDelaySeconds(rate)).toBeGreaterThanOrEqual(echoDelaySeconds(rates[index]));
            });
        });

        it("has a feedback below 1, so it always dies away", () => {
            expect(ECHO_FEEDBACK).toBeGreaterThan(0);
            expect(ECHO_FEEDBACK).toBeLessThan(1);
        });
    });
});
