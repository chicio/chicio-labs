import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { fromGaYearMonth, isArchiveMonth, lastFinishedMonth, missingMonths, monthDateRange } from "./archive-months";

describe("archive-months", () => {
    describe("isArchiveMonth", () => {
        it("accepts yyyy-mm only", () => {
            expect(isArchiveMonth("2022-09")).toBe(true);
            expect(isArchiveMonth("2022-13")).toBe(false);
            expect(isArchiveMonth("202209")).toBe(false);
            expect(isArchiveMonth("2022-09-01")).toBe(false);
        });
    });

    describe("fromGaYearMonth", () => {
        it("turns GA4's yearMonth into an archive month", () => {
            expect(fromGaYearMonth("202209")).toBe("2022-09");
        });
    });

    describe("lastFinishedMonth", () => {
        let originalTimeZone: string | undefined;

        beforeEach(() => {
            originalTimeZone = process.env.TZ;
        });

        afterEach(() => {
            if (originalTimeZone === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = originalTimeZone;
            }
        });

        it("is the previous month once the settle margin has passed", () => {
            expect(lastFinishedMonth(new Date("2026-12-05T06:00:00Z"))).toBe("2026-11");
            expect(lastFinishedMonth(new Date("2026-12-31T23:59:59Z"))).toBe("2026-11");
        });

        it("crosses the year boundary", () => {
            expect(lastFinishedMonth(new Date("2027-01-04T06:00:00Z"))).toBe("2026-12");
            expect(lastFinishedMonth(new Date("2027-01-03T23:59:59Z"))).toBe("2026-11");
        });

        it("counts a month as finished only from the 4th of the next month, UTC", () => {
            expect(lastFinishedMonth(new Date("2026-12-03T23:59:59Z"))).toBe("2026-10");
            expect(lastFinishedMonth(new Date("2026-12-04T00:00:00Z"))).toBe("2026-11");
        });

        it("keeps the previous month open for the whole of the 1st to the 3rd", () => {
            expect(lastFinishedMonth(new Date("2026-12-01T00:00:00Z"))).toBe("2026-10");
            expect(lastFinishedMonth(new Date("2026-12-02T12:00:00Z"))).toBe("2026-10");
        });

        it("handles the short February margin", () => {
            expect(lastFinishedMonth(new Date("2027-03-03T23:59:59Z"))).toBe("2027-01");
            expect(lastFinishedMonth(new Date("2027-03-04T00:00:00Z"))).toBe("2027-02");
        });

        it.each(["America/Los_Angeles", "Pacific/Kiritimati"])(
            "reads the edge in UTC, whatever the local zone (%s)",
            (zone) => {
                process.env.TZ = zone;
                const justBefore = new Date("2026-12-03T23:59:59Z");
                const justAfter = new Date("2026-12-04T00:00:00Z");

                expect(
                    justBefore.getDate() !== justBefore.getUTCDate() || justAfter.getDate() !== justAfter.getUTCDate(),
                ).toBe(true);
                expect(lastFinishedMonth(justBefore)).toBe("2026-10");
                expect(lastFinishedMonth(justAfter)).toBe("2026-11");
            },
        );
    });

    describe("monthDateRange", () => {
        it("covers the first to the last day of a month", () => {
            expect(monthDateRange("2026-11")).toEqual({ startDate: "2026-11-01", endDate: "2026-11-30" });
            expect(monthDateRange("2026-12")).toEqual({ startDate: "2026-12-01", endDate: "2026-12-31" });
        });

        it("knows leap Februaries", () => {
            expect(monthDateRange("2024-02").endDate).toBe("2024-02-29");
            expect(monthDateRange("2026-02").endDate).toBe("2026-02-28");
        });
    });

    describe("missingMonths", () => {
        it("lists every month from the first to the last when nothing is archived", () => {
            expect(missingMonths("2022-11", "2023-02", [])).toEqual(["2022-11", "2022-12", "2023-01", "2023-02"]);
        });

        it("never lists an archived month and heals holes", () => {
            expect(missingMonths("2022-11", "2023-02", ["2022-11", "2023-01"])).toEqual(["2022-12", "2023-02"]);
        });

        it("is empty when the archive is complete", () => {
            expect(missingMonths("2022-11", "2022-12", ["2022-11", "2022-12"])).toEqual([]);
        });

        it("is empty when the first month is after the last finished one", () => {
            expect(missingMonths("2026-12", "2026-11", [])).toEqual([]);
        });
    });
});
