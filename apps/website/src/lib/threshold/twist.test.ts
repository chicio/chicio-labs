import { describe, expect, it } from "vitest";
import { edgeRadius, maxTwist, twistAngle, twistFactor } from "./twist";

const radii = Array.from({ length: 121 }, (_, index) => index / 100);

describe("twist", () => {
    describe("twistFactor", () => {
        it("is greatest at the centre", () => {
            expect(twistFactor(0)).toBe(1);

            for (const radius of radii) {
                expect(twistFactor(radius)).toBeLessThanOrEqual(twistFactor(0));
            }
        });

        it("is 0 at the edge radius and beyond it", () => {
            expect(twistFactor(edgeRadius)).toBe(0);

            for (const radius of radii.filter((value) => value >= edgeRadius)) {
                expect(twistFactor(radius)).toBe(0);
            }
        });

        it("never grows with the distance from the centre", () => {
            for (let index = 1; index < radii.length; index++) {
                expect(twistFactor(radii[index])).toBeLessThanOrEqual(twistFactor(radii[index - 1]));
            }
        });

        it("stays between 0 and 1 and does not depend on the side of the centre", () => {
            for (const radius of radii) {
                expect(twistFactor(radius)).toBeGreaterThanOrEqual(0);
                expect(twistFactor(radius)).toBeLessThanOrEqual(1);
                expect(twistFactor(-radius)).toBe(twistFactor(radius));
            }
        });

        it("falls off with the square of the distance left to the edge", () => {
            expect(twistFactor(edgeRadius / 2)).toBeCloseTo(0.25);
            expect(twistFactor(edgeRadius / 4)).toBeCloseTo(0.5625);
        });

        it("is still winding just inside the edge", () => {
            expect(twistFactor(edgeRadius - 0.01)).toBeGreaterThan(0);
        });
    });

    describe("twistAngle", () => {
        it("is the maximum twist at the centre of a fully wound swirl", () => {
            expect(twistAngle(0, 1)).toBe(maxTwist);
        });

        it("is 0 without strength, and at and beyond the edge whatever the strength", () => {
            expect(twistAngle(0, 0)).toBe(0);
            expect(twistAngle(edgeRadius, 1)).toBe(0);
            expect(twistAngle(1, 1)).toBe(0);
        });

        it("winds two full turns at the centre when fully wound", () => {
            expect(maxTwist).toBeCloseTo(4 * Math.PI);
        });

        it("scales with the strength", () => {
            expect(twistAngle(0.3, 0.5)).toBeCloseTo(twistAngle(0.3, 1) / 2);
        });
    });
});
