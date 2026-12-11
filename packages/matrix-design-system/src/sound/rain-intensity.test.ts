import { describe, it, expect } from "vitest";
import {
    MAX_COLUMNS,
    MAX_SPREAD,
    MAX_STEP_RATE,
    MIN_COLUMNS,
    MIN_INTENSITY,
    rainColumns,
    rainIntensity,
    rainSpread,
    sanitizeRainInput,
} from "./rain-intensity";
import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";
import { MATRIX_RAIN_DEFAULTS, MATRIX_RAIN_PRESETS } from "../state/matrix-rain/matrix-settings";

const nonsense = [0, -1, -1e9, 0.5, 1, 7, 20, 1e3, 1e9, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

const grid = (values: number[]): RainSoundInput[] =>
    values.flatMap((stepRate) =>
        values.flatMap((density) => values.map((columns) => ({ stepRate, density, columns }))),
    );

const everyInput = grid(nonsense);

const classic: RainSoundInput = {
    stepRate: MATRIX_RAIN_DEFAULTS.rain.stepRate,
    density: MATRIX_RAIN_DEFAULTS.rain.density,
    columns: 60,
};

describe("rain intensity", () => {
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
});
