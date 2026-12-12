import { describe, it, expect } from "vitest";
import { collectionStartYear, collectionStatsOf } from "./collection-stats";

const generations = (...values: string[]) => values.map((generation) => ({ generation }));

describe("collection-stats", () => {
    describe("collectionStatsOf", () => {
        it("counts the Consoles, the Games, the distinct generations and the years since the collection started", () => {
            const stats = collectionStatsOf(
                generations("3rd", "5th", "5th", "8th"),
                [{}, {}, {}, {}, {}],
                new Date(2026, 5, 1),
            );

            expect(stats).toEqual({ consoles: 4, games: 5, generations: 3, years: 34 });
        });

        it("counts every Console once, whatever its generation", () => {
            const consoles = generations("7th", "7th", "7th");

            expect(collectionStatsOf(consoles, [], new Date(2026, 0, 1))).toMatchObject({
                consoles: 3,
                generations: 1,
            });
        });

        it("has a generation count between 0 and the number of Consoles, equal to the distinct generations", () => {
            for (const values of [[], ["3rd"], ["3rd", "4th"], ["3rd", "3rd", "4th", "4th", "9th"]]) {
                const stats = collectionStatsOf(generations(...values), [], new Date(2026, 0, 1));

                expect(stats.generations).toBe(new Set(values).size);
                expect(stats.generations).toBeLessThanOrEqual(stats.consoles);
            }
        });

        it("counts the years as the year of the date it is given minus 1992", () => {
            for (const year of [1992, 2000, 2026, 2040]) {
                expect(collectionStatsOf([], [], new Date(year, 11, 31)).years).toBe(year - collectionStartYear);
            }
        });

        it("starts the collection in 1992", () => {
            expect(collectionStartYear).toBe(1992);
        });

        it("is zero everywhere but the years for an empty collection", () => {
            expect(collectionStatsOf([], [], new Date(2026, 0, 1))).toEqual({
                consoles: 0,
                games: 0,
                generations: 0,
                years: 34,
            });
        });
    });
});
