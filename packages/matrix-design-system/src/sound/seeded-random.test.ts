import { describe, it, expect } from "vitest";
import { createSeededRandom } from "./seeded-random";

describe("createSeededRandom", () => {
    const sequence = (seed: number, length = 50) => {
        const random = createSeededRandom(seed);

        return Array.from({ length }, () => random());
    };

    it("gives the same sequence for the same seed", () => {
        expect(sequence(42)).toEqual(sequence(42));
    });

    it("gives a different sequence for a different seed", () => {
        expect(sequence(1)).not.toEqual(sequence(2));
    });

    it.each([0, 1, 42, 2 ** 32 - 1, -1, 1.5])("stays within [0, 1) for seed %s", (seed) => {
        sequence(seed, 1000).forEach((value) => {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
        });
    });

    it("spreads over the whole range", () => {
        const values = sequence(7, 2000);

        expect(Math.min(...values)).toBeLessThan(0.05);
        expect(Math.max(...values)).toBeGreaterThan(0.95);
    });
});
