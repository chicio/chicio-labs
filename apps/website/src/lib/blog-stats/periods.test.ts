import { describe, it, expect } from "vitest";
import {
    enumerateMonths,
    isoWeekStart,
    recentMonths,
    recentWeeks,
    toDateString,
    toIsoWeekKey,
    toMonthKey,
    weeklyWindowStart,
} from "./periods";

const day = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

describe("periods", () => {
    describe("toMonthKey", () => {
        it("formats the UTC year and month as yyyymm", () => {
            expect(toMonthKey(day("2026-12-05"))).toBe("202612");
            expect(toMonthKey(day("2026-01-31"))).toBe("202601");
        });
    });

    describe("toDateString", () => {
        it("formats a UTC date as yyyy-mm-dd", () => {
            expect(toDateString(day("2026-03-09"))).toBe("2026-03-09");
        });
    });

    describe("isoWeekStart", () => {
        it("returns the Monday of the week, midnight UTC", () => {
            expect(toDateString(isoWeekStart(day("2026-12-05")))).toBe("2026-11-30");
            expect(toDateString(isoWeekStart(day("2026-11-30")))).toBe("2026-11-30");
            expect(toDateString(isoWeekStart(day("2026-12-06")))).toBe("2026-11-30");
        });
    });

    describe("toIsoWeekKey", () => {
        it("matches the ISO week GA4 reports as isoYearIsoWeek", () => {
            expect(toIsoWeekKey(day("2026-12-05"))).toBe("202649");
            expect(toIsoWeekKey(day("2026-01-05"))).toBe("202602");
        });

        it("assigns the days around New Year to the ISO year of their Thursday", () => {
            expect(toIsoWeekKey(day("2021-01-03"))).toBe("202053");
            expect(toIsoWeekKey(day("2024-12-30"))).toBe("202501");
            expect(toIsoWeekKey(day("2026-12-31"))).toBe("202653");
        });
    });

    describe("enumerateMonths", () => {
        it("lists every month between two keys, crossing the year", () => {
            expect(enumerateMonths("202511", "202602")).toEqual(["202511", "202512", "202601", "202602"]);
        });
    });

    describe("recentMonths", () => {
        it("lists twelve months ending with the current one", () => {
            const months = recentMonths(day("2026-12-05"));

            expect(months).toHaveLength(12);
            expect(months[0]).toBe("202601");
            expect(months[11]).toBe("202612");
        });

        it("crosses the year boundary", () => {
            const months = recentMonths(day("2026-03-15"));

            expect(months[0]).toBe("202504");
            expect(months[11]).toBe("202603");
        });
    });

    describe("weeklyWindowStart", () => {
        it("starts on the Monday of the week holding the first day of two months ago", () => {
            expect(toDateString(weeklyWindowStart(day("2026-12-05")))).toBe("2026-09-28");
        });
    });

    describe("recentWeeks", () => {
        it("lists every ISO week from the window start to the current week", () => {
            const weeks = recentWeeks(day("2026-12-05"));

            expect(weeks[0]).toBe("202640");
            expect(weeks[weeks.length - 1]).toBe("202649");
            expect(weeks).toHaveLength(10);
        });
    });
});
