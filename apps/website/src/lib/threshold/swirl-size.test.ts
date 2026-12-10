import { describe, expect, it } from "vitest";
import { maxSwirlPixelRatio, swirlResolutionScale, swirlSizeFor } from "./swirl-size";

describe("swirl-size", () => {
    describe("swirlSizeFor", () => {
        it.each([
            [1, 1280, 720, 640, 360],
            [2, 2560, 1440, 1280, 720],
            [1.5, 1920, 1080, 960, 540],
        ])("is half the device-pixel size at a ratio of %s", (ratio, rainWidth, rainHeight, width, height) => {
            expect(swirlSizeFor({ width: rainWidth, height: rainHeight }, ratio)).toEqual({ width, height });
        });

        it("stops growing above a ratio of 2: a 3x screen gets the CSS size of the viewport", () => {
            expect(swirlSizeFor({ width: 3000, height: 1800 }, 3)).toEqual({ width: 1000, height: 600 });
        });

        it("never exceeds half the device-pixel size, whatever the ratio", () => {
            for (const ratio of [0.5, 1, 1.25, 1.5, 2, 2.5, 3, 4]) {
                const rain = { width: Math.round(1366 * ratio), height: Math.round(768 * ratio) };
                const size = swirlSizeFor(rain, ratio);

                expect(size.width).toBeLessThanOrEqual(Math.ceil(rain.width * swirlResolutionScale));
                expect(size.height).toBeLessThanOrEqual(Math.ceil(rain.height * swirlResolutionScale));
            }
        });

        it("rounds to whole pixels and keeps at least one", () => {
            expect(swirlSizeFor({ width: 3, height: 3 }, 1)).toEqual({ width: 2, height: 2 });
            expect(swirlSizeFor({ width: 1, height: 1 }, 1)).toEqual({ width: 1, height: 1 });
        });

        it.each([0, -1, Number.NaN])("treats a ratio of %s as 1", (ratio) => {
            expect(swirlSizeFor({ width: 640, height: 360 }, ratio)).toEqual({ width: 320, height: 180 });
        });

        it("names the numbers it is tuned with", () => {
            expect(swirlResolutionScale).toBe(0.5);
            expect(maxSwirlPixelRatio).toBe(2);
        });
    });
});
