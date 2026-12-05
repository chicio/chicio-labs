import { describe, it, expect } from "vitest";
import {
    buildAgentFamilies,
    mapAgentBucketCounts,
    mapFamilyRows,
    normalizeContinent,
    shareByFamily,
    toIsoDate,
} from "./agent-analytics";

const row = (dimensions: string[], metric: string) => ({
    dimensionValues: dimensions.map((value) => ({ value })),
    metricValues: [{ value: metric }],
});

describe("agent-analytics", () => {
    describe("normalizeContinent", () => {
        it("names the unset continent Unknown", () => {
            expect(normalizeContinent("(not set)")).toBe("Unknown");
            expect(normalizeContinent("Europe")).toBe("Europe");
        });
    });

    describe("mapAgentBucketCounts", () => {
        it("counts page_view rows as markdown views and agent_fetch rows as Agent Fetches, per bucket", () => {
            const rows = [
                row(["202612", "agent_fetch"], "7"),
                row(["202611", "page_view"], "10"),
                row(["202612", "page_view"], "2"),
            ];

            expect(mapAgentBucketCounts(rows)).toEqual([
                { bucket: "202611", markdownViews: 10, agentFetches: 0 },
                { bucket: "202612", markdownViews: 2, agentFetches: 7 },
            ]);
        });

        it("ignores other events and rows with no bucket", () => {
            const rows = [row(["202612", "scroll"], "99"), row(["", "agent_fetch"], "5")];

            expect(mapAgentBucketCounts(rows)).toEqual([]);
            expect(mapAgentBucketCounts(null)).toEqual([]);
        });
    });

    describe("mapFamilyRows", () => {
        it("reads the bucket, the Agent Family, its purpose and the fetch count", () => {
            expect(mapFamilyRows([row(["202612", "ClaudeBot", "training"], "4")])).toEqual([
                { bucket: "202612", family: "ClaudeBot", purpose: "training", fetches: 4 },
            ]);
        });

        it("falls back to Other and the tool purpose for an unset family or an unknown purpose", () => {
            expect(mapFamilyRows([row(["202612", "(not set)", "(not set)"], "1")])).toEqual([
                { bucket: "202612", family: "Other", purpose: "tool", fetches: 1 },
            ]);
        });

        it("also folds an empty family into Other", () => {
            expect(mapFamilyRows([row(["202612", "", "search"], "2")])).toEqual([
                { bucket: "202612", family: "Other", purpose: "search", fetches: 2 },
            ]);
        });
    });

    describe("shareByFamily", () => {
        it("sums fetches per family and sorts the biggest first", () => {
            const shares = shareByFamily([
                { bucket: "202611", family: "curl", purpose: "tool", fetches: 2 },
                { bucket: "202611", family: "GPTBot", purpose: "training", fetches: 5 },
                { bucket: "202612", family: "curl", purpose: "tool", fetches: 4 },
            ]);

            expect(shares).toEqual([
                { family: "curl", purpose: "tool", fetches: 6 },
                { family: "GPTBot", purpose: "training", fetches: 5 },
            ]);
        });
    });

    describe("toIsoDate", () => {
        it("turns GA's yyyymmdd into an ISO date and ignores anything else", () => {
            expect(toIsoDate("20261205")).toBe("2026-12-05");
            expect(toIsoDate("")).toBe("");
        });
    });

    describe("buildAgentFamilies", () => {
        const today = new Date("2026-12-05T12:00:00Z");
        const monthly = [
            { bucket: "202411", family: "GPTBot", purpose: "training" as const, fetches: 50 },
            { bucket: "202611", family: "ClaudeBot", purpose: "training" as const, fetches: 8 },
            { bucket: "202612", family: "ClaudeBot", purpose: "training" as const, fetches: 2 },
        ];
        const weekly = [{ bucket: "202649", family: "ClaudeBot", purpose: "training" as const, fetches: 2 }];

        it("computes one share list per period: all from every month, 12 months from the last twelve, 3 months from the weeks", () => {
            const families = buildAgentFamilies(monthly, weekly, "2024-11-02", today);

            expect(families.since).toBe("2024-11-02");
            expect(families.byPeriod.all.map((share) => [share.family, share.fetches])).toEqual([
                ["GPTBot", 50],
                ["ClaudeBot", 10],
            ]);
            expect(families.byPeriod["12m"]).toEqual([{ family: "ClaudeBot", purpose: "training", fetches: 10 }]);
            expect(families.byPeriod["3m"]).toEqual([{ family: "ClaudeBot", purpose: "training", fetches: 2 }]);
        });

        it("is empty before the first Agent Fetch", () => {
            expect(buildAgentFamilies([], [], "", today).byPeriod.all).toEqual([]);
        });
    });
});
