import { describe, it, expect } from "vitest";
import { formatPlayTime } from "./play-time";

const pattern = /^\d{6,}:\d{2}:\d{2}$/;

describe("play-time", () => {
    describe("formatPlayTime", () => {
        it("is zero at the start of the collection", () => {
            expect(formatPlayTime(new Date(1992, 0, 1, 0, 0, 0))).toBe("000000:00:00");
        });

        it("counts seconds, minutes and hours", () => {
            expect(formatPlayTime(new Date(1992, 0, 1, 0, 0, 59))).toBe("000000:00:59");
            expect(formatPlayTime(new Date(1992, 0, 1, 0, 1, 0))).toBe("000000:01:00");
            expect(formatPlayTime(new Date(1992, 0, 1, 1, 0, 0))).toBe("000001:00:00");
        });

        it("counts the hours of whole days", () => {
            expect(formatPlayTime(new Date(1992, 0, 2, 0, 0, 0))).toBe("000024:00:00");
        });

        it("is zero before the collection started", () => {
            expect(formatPlayTime(new Date(1980, 0, 1))).toBe("000000:00:00");
        });

        it("always has a six digit hours field, and minutes and seconds below 60", () => {
            for (let step = 0; step < 500; step += 1) {
                const time = formatPlayTime(new Date(1992, 0, 1, 0, 0, step * 7919));
                const [, minutes, seconds] = time.split(":").map(Number);

                expect(time).toMatch(pattern);
                expect(time.split(":")[0]).toHaveLength(6);
                expect(minutes).toBeLessThan(60);
                expect(seconds).toBeLessThan(60);
            }
        });

        it("never goes backwards as time passes", () => {
            let previous = "";

            for (let step = 0; step < 500; step += 1) {
                const time = formatPlayTime(new Date(2026, 0, 1, 0, 0, step * 4231));

                expect(time >= previous).toBe(true);
                previous = time;
            }
        });

        it("has the time of a recent date in hours since 1992", () => {
            const hours = Number(formatPlayTime(new Date(2026, 5, 1)).split(":")[0]);

            expect(hours).toBeGreaterThan(290000);
            expect(hours).toBeLessThan(310000);
        });
    });
});
