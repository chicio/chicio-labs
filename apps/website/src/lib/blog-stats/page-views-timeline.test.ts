import { describe, it, expect } from "vitest";
import { buildPageViewsTimeline } from "./page-views-timeline";
import type { AnalyticsStats, HistoricalAnalytics } from "@/types/content/analytics-stats";

const historical: HistoricalAnalytics = {
    window: { start: "May 2017", end: "May 2021" },
    totals: { pageViews: 148579, users: 77736, sessions: 97173 },
    byContinent: [],
    byDevice: [],
    pageViewsCumulativeAnchors: [
        { month: "201705", total: 0 },
        { month: "202105", total: 148579 },
    ],
};

const today = new Date("2026-12-05T12:00:00Z");

const ga4With = (overrides: Partial<AnalyticsStats>): AnalyticsStats => ({
    totals: { pageViews: 0, users: 0, sessions: 0 },
    viewsPerMonth: [],
    viewsPerWeek: [],
    topPosts: [],
    byContinent: [],
    byDevice: [],
    byBrowser: [],
    byOs: [],
    since: "",
    ...overrides,
});

describe("buildPageViewsTimeline", () => {
    describe("all time", () => {
        it("produces a dashed estimated monthly ramp summing to the historical total when GA4 is absent", () => {
            const { points, granularity } = buildPageViewsTimeline(historical, null, today).all;

            expect(granularity).toBe("month");
            expect(points).toHaveLength(49);
            expect(points.every((point) => point.live === null)).toBe(true);
            const sum = points.reduce((acc, point) => acc + (point.estimated ?? 0), 0);
            expect(sum).toBeGreaterThanOrEqual(148579 - 49);
            expect(sum).toBeLessThanOrEqual(148579 + 49);
            expect(points[0].bucket).toBe("201705");
            expect(points[points.length - 1].bucket).toBe("202105");
            expect((points[48].estimated ?? 0) > (points[0].estimated ?? 0)).toBe(true);
        });

        it("appends solid live months and bridges the last estimated month", () => {
            const ga4 = ga4With({
                viewsPerMonth: [
                    { month: "202201", views: 5000 },
                    { month: "202202", views: 4000 },
                ],
            });

            const { points } = buildPageViewsTimeline(historical, ga4, today).all;

            expect(points).toHaveLength(51);
            const bridge = points.find((point) => point.bucket === "202105");
            expect(bridge?.estimated).not.toBeNull();
            expect(bridge?.live).toBe(bridge?.estimated);

            const live = points.filter((point) => point.bucket.startsWith("2022"));
            expect(live.map((point) => point.live)).toEqual([5000, 4000]);
            expect(live.every((point) => point.estimated === null)).toBe(true);
        });
    });

    describe("12 months", () => {
        it("lists the last twelve months as live points, filling the quiet ones with zero", () => {
            const ga4 = ga4With({ viewsPerMonth: [{ month: "202611", views: 900 }] });

            const { points, granularity } = buildPageViewsTimeline(historical, ga4, today)["12m"];

            expect(granularity).toBe("month");
            expect(points).toHaveLength(12);
            expect(points[0]).toEqual({ bucket: "202601", estimated: null, live: 0 });
            expect(points[10]).toEqual({ bucket: "202611", estimated: null, live: 900 });
            expect(points[11].live).toBe(0);
        });

        it("has no points without GA4", () => {
            expect(buildPageViewsTimeline(historical, null, today)["12m"].points).toEqual([]);
        });
    });

    describe("3 months", () => {
        it("lists the weeks since the start of the window as live points", () => {
            const ga4 = ga4With({ viewsPerWeek: [{ week: "202648", views: 120 }] });

            const { points, granularity } = buildPageViewsTimeline(historical, ga4, today)["3m"];

            expect(granularity).toBe("week");
            expect(points).toHaveLength(10);
            expect(points[0].bucket).toBe("202640");
            expect(points[8]).toEqual({ bucket: "202648", estimated: null, live: 120 });
            expect(points[9].live).toBe(0);
        });

        it("has no points without GA4", () => {
            expect(buildPageViewsTimeline(historical, null, today)["3m"].points).toEqual([]);
        });
    });
});
