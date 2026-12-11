import { describe, it, expect } from "vitest";
import {
    MAX_COLUMNS,
    MAX_DROPS_PER_SECOND,
    MAX_DROP_DECAY,
    MAX_DROP_FREQUENCY,
    MAX_DROP_OFFSET,
    MAX_DROP_Q,
    MAX_SPREAD,
    MAX_STEP_RATE,
    MAX_WINDOW,
    MIN_COLUMNS,
    MIN_DROPS_PER_SECOND,
    MIN_DROP_DECAY,
    MIN_DROP_FREQUENCY,
    MIN_DROP_Q,
    MIN_INTENSITY,
    createRainDropGenerator,
    dropsPerSecond,
    fillPinkNoise,
    rainColumns,
    rainIntensity,
    rainSpread,
    sanitizeRainInput,
} from "./rain-drops";
import type { RainDrop } from "./rain-drops";
import { createSeededRandom } from "./seeded-random";
import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";
import { MATRIX_RAIN_DEFAULTS, MATRIX_RAIN_PRESETS } from "../state/matrix-rain/matrix-settings";

const nonsense = [0, -1, -1e9, 0.5, 1, 7, 20, 1e3, 1e9, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

const grid = (values: number[]): RainSoundInput[] =>
    values.flatMap((stepRate) =>
        values.flatMap((density) => values.map((columns) => ({ stepRate, density, columns }))),
    );

const everyInput = grid(nonsense);

const extremes = grid([-1, 0, 1, 20, 1e9, Number.NaN, Number.POSITIVE_INFINITY]);

const dropsOver = (input: RainSoundInput, seed: number, seconds: number) => {
    const generator = createRainDropGenerator(createSeededRandom(seed));
    const drops: RainDrop[] = [];

    for (let from = 0; from < seconds; from += 5) {
        drops.push(...generator.dropsBetween(input, from, Math.min(from + 5, seconds)));
    }

    return drops;
};

const classic: RainSoundInput = {
    stepRate: MATRIX_RAIN_DEFAULTS.rain.stepRate,
    density: MATRIX_RAIN_DEFAULTS.rain.density,
    columns: 60,
};

describe("rain drops", () => {
    describe("rainIntensity", () => {
        it("stays within 0.2 and 1 for any settings, nonsense included", () => {
            everyInput.forEach((input) => {
                const intensity = rainIntensity(input);

                expect(Number.isFinite(intensity)).toBe(true);
                expect(intensity).toBeGreaterThanOrEqual(MIN_INTENSITY);
                expect(intensity).toBeLessThanOrEqual(1);
            });
        });

        it("never decreases as the rain gets faster", () => {
            [0.99, 0.95, 0.9, 0.5, 0].forEach((density) => {
                let previous = 0;

                for (let stepRate = 1; stepRate <= MAX_STEP_RATE; stepRate += 1) {
                    const intensity = rainIntensity({ stepRate, density, columns: 60 });

                    expect(intensity).toBeGreaterThanOrEqual(previous);
                    previous = intensity;
                }
            });
        });

        it("never decreases as the rain gets less sparse (a lower Density)", () => {
            [1, 10, 28, 60].forEach((stepRate) => {
                let previous = 0;

                for (let density = 1; density >= 0; density -= 0.01) {
                    const intensity = rainIntensity({ stepRate, density, columns: 60 });

                    expect(intensity).toBeGreaterThanOrEqual(previous);
                    previous = intensity;
                }
            });
        });

        it("is a light shower on Classic and a downpour on Overload", () => {
            const [classicIntensity, overloadIntensity] = [
                MATRIX_RAIN_PRESETS.Classic,
                MATRIX_RAIN_PRESETS.Overload,
            ].map((preset) => rainIntensity({ ...preset.rain, columns: 60 }));

            expect(classicIntensity).toBeCloseTo(0.2 + (0.8 * (0.05 * 10)) / 5, 10);
            expect(overloadIntensity).toBeGreaterThan(classicIntensity);
            expect(overloadIntensity).toBeLessThanOrEqual(1);
        });

        it("does not depend on the Columns", () => {
            expect(rainIntensity({ ...classic, columns: 1 })).toBe(rainIntensity({ ...classic, columns: 500 }));
        });
    });

    describe("dropsPerSecond", () => {
        it("is 12 plus 70 for each unit of intensity", () => {
            expect(dropsPerSecond(0.2)).toBeCloseTo(26, 10);
            expect(dropsPerSecond(1)).toBe(82);
            expect(MIN_DROPS_PER_SECOND).toBeCloseTo(26, 10);
            expect(MAX_DROPS_PER_SECOND).toBe(82);
        });
    });

    describe("sanitizeRainInput", () => {
        it("keeps every setting finite and in range", () => {
            everyInput.forEach((input) => {
                const { stepRate, density, columns } = sanitizeRainInput(input);

                expect(stepRate).toBeGreaterThanOrEqual(1);
                expect(stepRate).toBeLessThanOrEqual(MAX_STEP_RATE);
                expect(density).toBeGreaterThanOrEqual(0);
                expect(density).toBeLessThanOrEqual(1);
                expect(Number.isInteger(columns)).toBe(true);
                expect(columns).toBeGreaterThanOrEqual(MIN_COLUMNS);
                expect(columns).toBeLessThanOrEqual(MAX_COLUMNS);
            });
        });

        it("replaces what is not a number with Classic-like defaults", () => {
            expect(sanitizeRainInput({ stepRate: Number.NaN, density: Number.NaN, columns: Number.NaN })).toEqual({
                stepRate: 10,
                density: 0.95,
                columns: 40,
            });
        });
    });

    describe("rainColumns", () => {
        it("counts the Columns that fit across a width", () => {
            expect(rainColumns(800, 20)).toBe(40);
            expect(rainColumns(805, 20)).toBe(40);
        });

        it("stays within 1 and 500, whatever it is told", () => {
            expect(rainColumns(0, 20)).toBe(MIN_COLUMNS);
            expect(rainColumns(1e9, 1)).toBe(MAX_COLUMNS);
            expect(rainColumns(800, 0)).toBe(MIN_COLUMNS);
            expect(rainColumns(800, -5)).toBe(MIN_COLUMNS);
            expect(rainColumns(Number.NaN, 20)).toBe(MIN_COLUMNS);
            expect(rainColumns(800, Number.NaN)).toBe(MIN_COLUMNS);
            expect(rainColumns(Number.POSITIVE_INFINITY, 20)).toBe(MIN_COLUMNS);
            expect(rainColumns(800, Number.POSITIVE_INFINITY)).toBe(MIN_COLUMNS);
        });
    });

    describe("rainSpread", () => {
        it("grows with the Columns and never passes 0.9", () => {
            let previous = 0;

            for (let columns = 1; columns <= MAX_COLUMNS; columns += 1) {
                const spread = rainSpread(columns);

                expect(spread).toBeGreaterThanOrEqual(previous);
                expect(spread).toBeLessThanOrEqual(MAX_SPREAD);
                previous = spread;
            }
        });

        it("is 0.18 for a handful of Columns and the full 0.9 from 50 Columns", () => {
            expect(rainSpread(1)).toBeCloseTo(0.18, 10);
            expect(rainSpread(10)).toBeCloseTo(0.18, 10);
            expect(rainSpread(25)).toBeCloseTo(0.45, 10);
            expect(rainSpread(50)).toBeCloseTo(0.9, 10);
            expect(rainSpread(500)).toBeCloseTo(0.9, 10);
        });

        it("stays finite for nonsense", () => {
            [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -5, 0].forEach((columns) => {
                const spread = rainSpread(columns);

                expect(Number.isFinite(spread)).toBe(true);
                expect(spread).toBeGreaterThan(0);
                expect(spread).toBeLessThanOrEqual(MAX_SPREAD);
            });
        });
    });

    describe("every drop, for any input", () => {
        it("stays within fixed finite bounds", () => {
            extremes.forEach((input) => {
                dropsOver(input, 1, 1).forEach((drop) => {
                    const spread = rainSpread(sanitizeRainInput(input).columns);

                    expect(Object.values(drop).every(Number.isFinite)).toBe(true);
                    expect(drop.frequency).toBeGreaterThanOrEqual(MIN_DROP_FREQUENCY);
                    expect(drop.frequency).toBeLessThanOrEqual(MAX_DROP_FREQUENCY);
                    expect(drop.q).toBeGreaterThanOrEqual(MIN_DROP_Q);
                    expect(drop.q).toBeLessThanOrEqual(MAX_DROP_Q);
                    expect(drop.decay).toBeGreaterThanOrEqual(MIN_DROP_DECAY);
                    expect(drop.decay).toBeLessThanOrEqual(MAX_DROP_DECAY);
                    expect(drop.offset).toBeGreaterThanOrEqual(0);
                    expect(drop.offset).toBeLessThanOrEqual(MAX_DROP_OFFSET);
                    expect(drop.peak).toBeGreaterThan(0);
                    expect(drop.peak).toBeLessThanOrEqual(0.6);
                    expect(Math.abs(drop.pan)).toBeLessThanOrEqual(spread + 1e-12);
                });
            });
        });

        it("uses the whole range of offsets, bands and sharpness", () => {
            const drops = dropsOver(classic, 20, 60);
            const spans = (values: number[], min: number, max: number) =>
                Math.min(...values) < min + (max - min) * 0.05 && Math.max(...values) > max - (max - min) * 0.05;

            expect(
                spans(
                    drops.map((drop) => drop.offset),
                    0,
                    MAX_DROP_OFFSET,
                ),
            ).toBe(true);
            expect(
                spans(
                    drops.map((drop) => drop.frequency),
                    MIN_DROP_FREQUENCY,
                    MAX_DROP_FREQUENCY,
                ),
            ).toBe(true);
            expect(
                spans(
                    drops.map((drop) => drop.q),
                    MIN_DROP_Q,
                    MAX_DROP_Q,
                ),
            ).toBe(true);
            expect(
                spans(
                    drops.map((drop) => drop.decay),
                    MIN_DROP_DECAY,
                    MAX_DROP_DECAY,
                ),
            ).toBe(true);
        });

        it("peaks at a quarter to the full of 0.35 plus 0.25 for each unit of intensity", () => {
            const drops = dropsOver({ stepRate: 60, density: 0, columns: 60 }, 3, 30);
            const peaks = drops.map((drop) => drop.peak);

            expect(Math.max(...peaks)).toBeLessThanOrEqual(0.6);
            expect(Math.max(...peaks)).toBeGreaterThan(0.55);
            expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0.15);
            expect(Math.min(...peaks)).toBeLessThan(0.2);
        });

        it("rains louder drops as it rains harder", () => {
            const mean = (input: RainSoundInput) => {
                const drops = dropsOver(input, 4, 30);

                return drops.reduce((sum, drop) => sum + drop.peak, 0) / drops.length;
            };

            expect(mean({ stepRate: 60, density: 0, columns: 60 })).toBeGreaterThan(
                mean({ stepRate: 1, density: 0.99, columns: 60 }),
            );
        });

        it("spreads wider with more Columns and never past 0.9", () => {
            const widest = (columns: number) =>
                Math.max(...dropsOver({ ...classic, columns }, 5, 20).map((drop) => Math.abs(drop.pan)));

            expect(widest(5)).toBeLessThanOrEqual(0.18 + 1e-12);
            expect(widest(500)).toBeGreaterThan(widest(5));
            expect(widest(500)).toBeLessThanOrEqual(0.9);
        });

        it("lands on both sides", () => {
            const pans = dropsOver(classic, 6, 10).map((drop) => drop.pan);

            expect(Math.min(...pans)).toBeLessThan(-0.3);
            expect(Math.max(...pans)).toBeGreaterThan(0.3);
        });
    });

    describe("arrivals", () => {
        it("all lie inside the window asked for, in order", () => {
            const drops = createRainDropGenerator(createSeededRandom(7)).dropsBetween(classic, 12, 14);

            expect(drops.length).toBeGreaterThan(0);
            drops.forEach((drop) => {
                expect(drop.time).toBeGreaterThanOrEqual(12);
                expect(drop.time).toBeLessThan(14);
            });
            expect(drops.map((drop) => drop.time)).toEqual(drops.map((drop) => drop.time).sort((a, b) => a - b));
        });

        it("are the same for the same seed, and different for another", () => {
            expect(dropsOver(classic, 8, 5)).toEqual(dropsOver(classic, 8, 5));
            expect(dropsOver(classic, 8, 5)).not.toEqual(dropsOver(classic, 9, 5));
        });

        it.each([
            ["a shower", { stepRate: 1, density: 0.99, columns: 60 }, MIN_DROPS_PER_SECOND],
            ["Classic", classic, dropsPerSecond(rainIntensity(classic))],
            ["a downpour", { stepRate: 60, density: 0, columns: 60 }, MAX_DROPS_PER_SECOND],
        ])("come at the rate of %s over a long window", (_, input, perSecond) => {
            const seconds = 200;
            const drops = dropsOver(input, 11, seconds);

            expect(drops.length / seconds).toBeGreaterThan(perSecond * 0.9);
            expect(drops.length / seconds).toBeLessThan(perSecond * 1.1);
        });

        it("never come faster than the bound for the intensity, in any window, in chunks of any size", () => {
            const generator = createRainDropGenerator(createSeededRandom(12));
            const drops: RainDrop[] = [];

            for (let from = 0; from < 100; from += 0.3) {
                drops.push(...generator.dropsBetween(classic, from, from + 0.3));
            }

            expect(drops.length / 100).toBeLessThan(MAX_DROPS_PER_SECOND * 1.1);
            expect(drops.length / 100).toBeGreaterThan(dropsPerSecond(rainIntensity(classic)) * 0.9);
        });

        it("fall on exponential gaps: some gaps are short and some are several times the mean", () => {
            const times = dropsOver(classic, 13, 60).map((drop) => drop.time);
            const gaps = times.slice(1).map((time, index) => time - times[index]);
            const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

            expect(Math.min(...gaps)).toBeLessThan(mean / 5);
            expect(Math.max(...gaps)).toBeGreaterThan(mean * 3);
        });

        it("continue across calls without a gap, a repeat or a drop in the past", () => {
            const whole = dropsOver(classic, 14, 10);
            const generator = createRainDropGenerator(createSeededRandom(14));
            const parts = [
                ...generator.dropsBetween(classic, 0, 2.5),
                ...generator.dropsBetween(classic, 2.5, 6),
                ...generator.dropsBetween(classic, 6, 10),
            ];

            expect(parts.map((drop) => drop.time)).toEqual(whole.map((drop) => drop.time));
        });

        it("skip ahead rather than catch up when the clock has run on", () => {
            const generator = createRainDropGenerator(createSeededRandom(15));
            generator.dropsBetween(classic, 0, 1);

            const drops = generator.dropsBetween(classic, 50, 51);

            expect(drops.length).toBeGreaterThan(0);
            expect(drops.every((drop) => drop.time >= 50)).toBe(true);
        });

        it("cover at most 10 seconds in one call", () => {
            const drops = createRainDropGenerator(createSeededRandom(16)).dropsBetween(classic, 0, 1000);

            expect(drops.length).toBeGreaterThan(0);
            expect(Math.max(...drops.map((drop) => drop.time))).toBeLessThan(MAX_WINDOW);
        });

        it("follow the rain as it changes between calls", () => {
            const generator = createRainDropGenerator(createSeededRandom(17));
            const shower = generator.dropsBetween({ stepRate: 1, density: 0.99, columns: 60 }, 0, 60).length;
            const downpour = generator.dropsBetween({ stepRate: 60, density: 0, columns: 60 }, 60, 120).length;

            expect(downpour).toBeGreaterThan(shower * 2);
        });

        it.each([
            ["an empty window", 5, 5],
            ["a backwards window", 5, 4],
            ["a window that is not a number", Number.NaN, 4],
            ["a window that never ends", 0, Number.POSITIVE_INFINITY],
        ])("make none for %s", (_, from, to) => {
            expect(createRainDropGenerator(createSeededRandom(18)).dropsBetween(classic, from, to)).toEqual([]);
        });

        it("recover from a window that is not a number, and carry on from where they were", () => {
            const generator = createRainDropGenerator(createSeededRandom(19));
            generator.dropsBetween(classic, 0, 1);

            generator.dropsBetween(classic, Number.NaN, 2);
            const drops = generator.dropsBetween(classic, 2, 4);

            expect(drops.length).toBeGreaterThan(0);
            expect(drops.every((drop) => drop.time >= 2 && drop.time < 4)).toBe(true);
        });

        it.each([
            ["backwards", 5, 4],
            ["empty", 5, 5],
        ])("leave the generator where it was after a %s window", (_, from, to) => {
            const generator = createRainDropGenerator(createSeededRandom(21));

            generator.dropsBetween(classic, from, to);
            const drops = generator.dropsBetween(classic, 0, 1);

            expect(drops.length).toBeGreaterThan(0);
            expect(drops[0].time).toBe(0);
        });

        it("end at the end of the window, which is not part of it", () => {
            const drops = createRainDropGenerator(() => 0).dropsBetween(classic, 0, 0.001);

            expect(drops.map((drop) => drop.time)).toEqual([0, 0.0005]);
        });

        it("cannot loop forever, even on a random source that always answers 0", () => {
            const drops = createRainDropGenerator(() => 0).dropsBetween(classic, 0, 1);

            expect(drops.length).toBeGreaterThan(0);
            expect(drops.length).toBeLessThanOrEqual(2001);
        });
    });
});

describe("fillPinkNoise", () => {
    it("is finite and within -1..1", () => {
        const data = new Float32Array(44100 * 4);

        fillPinkNoise(data, createSeededRandom(1));

        expect(data.every((sample) => Number.isFinite(sample) && sample >= -1 && sample <= 1)).toBe(true);
    });

    it("is clamped to -1..1 even for a random source that pushes it past", () => {
        const data = new Float32Array(2000);

        fillPinkNoise(data, () => 1);

        expect(Math.max(...data)).toBe(1);
        expect(data.every((sample) => sample >= -1 && sample <= 1)).toBe(true);
    });

    it("filters white noise the way the Paul Kellet pink filter does", () => {
        const data = new Float32Array(4);

        fillPinkNoise(data, () => 1);

        expect(Array.from(data)).toEqual([
            expect.closeTo(0.181190416, 6),
            expect.closeTo(0.287897741, 6),
            expect.closeTo(0.360328865, 6),
            expect.closeTo(0.422701628, 6),
        ]);
    });

    it("has no offset: it swings around zero", () => {
        const data = new Float32Array(44100 * 2);
        fillPinkNoise(data, createSeededRandom(3));

        const mean = data.reduce((sum, sample) => sum + sample, 0) / data.length;

        expect(Math.abs(mean)).toBeLessThan(0.05);
        expect(Math.min(...data)).toBeLessThan(-0.1);
        expect(Math.max(...data)).toBeGreaterThan(0.1);
    });

    it("is not silence, and not white: low frequencies carry more than high ones", () => {
        const data = new Float32Array(44100);
        fillPinkNoise(data, createSeededRandom(2));

        const rms = Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
        const slow = data.reduce(
            (sum, sample, index) => (index > 0 ? sum + Math.abs(sample - data[index - 1]) : sum),
            0,
        );
        const level = data.reduce((sum, sample) => sum + Math.abs(sample), 0);

        expect(rms).toBeGreaterThan(0.05);
        expect(slow).toBeLessThan(level);
    });

    it("is the same for the same seed and different for another", () => {
        const fill = (seed: number) => {
            const data = new Float32Array(100);
            fillPinkNoise(data, createSeededRandom(seed));

            return Array.from(data);
        };

        expect(fill(1)).toEqual(fill(1));
        expect(fill(1)).not.toEqual(fill(2));
    });
});
