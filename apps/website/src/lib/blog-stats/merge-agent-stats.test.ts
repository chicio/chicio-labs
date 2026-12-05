import { describe, it, expect } from "vitest";
import { agentAudienceLabel, mergeAgentStats } from "./merge-agent-stats";
import type { AgentStats, AnalyticsStats } from "@/types/content/analytics-stats";

const today = new Date("2026-12-05T12:00:00Z");

const ga4: AnalyticsStats = {
    totals: { pageViews: 1000, users: 500, sessions: 600 },
    viewsPerMonth: [
        { month: "202605", views: 100 },
        { month: "202611", views: 300 },
        { month: "202612", views: 50 },
    ],
    viewsPerWeek: [
        { week: "202648", views: 40 },
        { week: "202649", views: 10 },
    ],
    topPosts: [],
    byContinent: [
        { label: "Europe", users: 300 },
        { label: "Unknown", users: 150 },
        { label: "Asia", users: 50 },
    ],
    byDevice: [
        { label: "desktop", users: 400 },
        { label: "mobile", users: 100 },
    ],
    byBrowser: [
        { label: "Chrome", users: 200 },
        { label: "(not set)", users: 120 },
        { label: "Safari", users: 90 },
        { label: "Firefox", users: 40 },
        { label: "Edge", users: 30 },
        { label: "Opera", users: 20 },
        { label: "Brave", users: 10 },
    ],
    byOs: [],
    since: "202205",
};

const agents: AgentStats = {
    users: 120,
    monthly: [
        { bucket: "202605", markdownViews: 20, agentFetches: 0 },
        { bucket: "202611", markdownViews: 10, agentFetches: 0 },
        { bucket: "202612", markdownViews: 0, agentFetches: 7 },
    ],
    weekly: [
        { bucket: "202648", markdownViews: 4, agentFetches: 0 },
        { bucket: "202649", markdownViews: 0, agentFetches: 7 },
    ],
    byContinent: [{ label: "Unknown", users: 120 }],
    byDevice: [{ label: "desktop", users: 120 }],
    byBrowser: [{ label: "(not set)", users: 120 }],
    byOs: [],
    families: null,
};

describe("mergeAgentStats", () => {
    describe("without agent stats", () => {
        it("returns no agent charts and still limits browsers and OS to the top six", () => {
            const result = mergeAgentStats(ga4, null, today);

            expect(result.agents).toBeNull();
            expect(result.ga4.byBrowser).toHaveLength(6);
            expect(result.ga4.totals).toEqual(ga4.totals);
            expect(result.ga4.byContinent).toEqual(ga4.byContinent);
        });
    });

    describe("totals and views", () => {
        it("adds the Agent Fetches to the page views and leaves users and sessions as GA counts them", () => {
            const { ga4: merged } = mergeAgentStats(ga4, agents, today);

            expect(merged.totals).toEqual({ pageViews: 1007, users: 500, sessions: 600 });
        });

        it("adds the Agent Fetches to the views of their month and week, not the old markdown page views", () => {
            const { ga4: merged } = mergeAgentStats(ga4, agents, today);

            expect(merged.viewsPerMonth).toEqual([
                { month: "202605", views: 100 },
                { month: "202611", views: 300 },
                { month: "202612", views: 57 },
            ]);
            expect(merged.viewsPerWeek).toEqual([
                { week: "202648", views: 40 },
                { week: "202649", views: 17 },
            ]);
        });

        it("keeps a bucket that only agents hit", () => {
            const onlyAgents: AgentStats = {
                ...agents,
                monthly: [{ bucket: "202610", markdownViews: 0, agentFetches: 3 }],
            };

            const { ga4: merged } = mergeAgentStats(ga4, onlyAgents, today);

            expect(merged.viewsPerMonth.find((entry) => entry.month === "202610")).toEqual({
                month: "202610",
                views: 3,
            });
        });
    });

    describe("audience charts", () => {
        it("takes the agents out of the dimension they were hiding in and shows them as one entry", () => {
            const { ga4: merged } = mergeAgentStats(ga4, agents, today);

            expect(merged.byContinent).toEqual([
                { label: "Europe", users: 300 },
                { label: agentAudienceLabel, users: 120 },
                { label: "Asia", users: 50 },
                { label: "Unknown", users: 30 },
            ]);
            expect(merged.byDevice).toEqual([
                { label: "desktop", users: 280 },
                { label: agentAudienceLabel, users: 120 },
                { label: "mobile", users: 100 },
            ]);
        });

        it("matches labels case-insensitively and never goes below zero", () => {
            const { ga4: merged } = mergeAgentStats(
                { ...ga4, byDevice: [{ label: "Desktop", users: 50 }] },
                agents,
                today,
            );

            expect(merged.byDevice).toEqual([{ label: agentAudienceLabel, users: 120 }]);
        });

        it("limits browsers to the top six after the agents are moved out", () => {
            const { ga4: merged } = mergeAgentStats(ga4, agents, today);

            expect(merged.byBrowser).toHaveLength(6);
            expect(merged.byBrowser.map((entry) => entry.label)).toContain(agentAudienceLabel);
            expect(merged.byBrowser.find((entry) => entry.label === "(not set)")).toBeUndefined();
        });

        it("adds no AI agents entry when no agent user was counted", () => {
            const { ga4: merged } = mergeAgentStats(
                ga4,
                { ...agents, byContinent: [], byDevice: [], byBrowser: [], byOs: [] },
                today,
            );

            expect(merged.byDevice).toEqual(ga4.byDevice);
        });
    });

    describe("people vs AI agents", () => {
        it("splits each month into people and agents: markdown page views and Agent Fetches are agents", () => {
            const result = mergeAgentStats(ga4, agents, today);

            const twelve = result.agents!.peopleVsAgents["12m"];

            expect(twelve.granularity).toBe("month");
            expect(twelve.points).toHaveLength(12);
            expect(twelve.points.find((point) => point.bucket === "202611")).toEqual({
                bucket: "202611",
                people: 290,
                agents: 10,
            });
            expect(twelve.points.find((point) => point.bucket === "202612")).toEqual({
                bucket: "202612",
                people: 50,
                agents: 7,
            });
        });

        it("starts the all-time series on the first GA4 month and leaves agents empty before the first agent month", () => {
            const all = mergeAgentStats(ga4, agents, today).agents!.peopleVsAgents.all;

            expect(all.granularity).toBe("month");
            expect(all.points[0]).toEqual({ bucket: "202205", people: 0, agents: null });
            expect(all.points[all.points.length - 1].bucket).toBe("202612");
            expect(all.points).toHaveLength(56);
            expect(all.points.filter((point) => point.agents === null)).toHaveLength(48);
            expect(all.points.find((point) => point.bucket === "202605")).toEqual({
                bucket: "202605",
                people: 80,
                agents: 20,
            });
        });

        it("counts zero agents for a month without agent traffic after the first agent month", () => {
            const all = mergeAgentStats(ga4, agents, today).agents!.peopleVsAgents.all;

            expect(all.points.find((point) => point.bucket === "202608")).toEqual({
                bucket: "202608",
                people: 0,
                agents: 0,
            });
        });

        it("has an all-time series without any agent value when no agent has been counted yet", () => {
            const none: AgentStats = { ...agents, monthly: [], weekly: [] };
            const all = mergeAgentStats(ga4, none, today).agents!.peopleVsAgents.all;

            expect(all.points).toHaveLength(56);
            expect(all.points.every((point) => point.agents === null)).toBe(true);
        });

        it("has an empty all-time series when GA4 has no month yet", () => {
            const empty: AnalyticsStats = { ...ga4, since: "", viewsPerMonth: [] };

            expect(mergeAgentStats(empty, agents, today).agents!.peopleVsAgents.all.points).toEqual([]);
        });

        it("leaves agents empty in the weeks before the first agent month", () => {
            const late: AgentStats = {
                ...agents,
                monthly: [{ bucket: "202612", markdownViews: 0, agentFetches: 7 }],
                weekly: [{ bucket: "202649", markdownViews: 0, agentFetches: 7 }],
            };
            const weeks = mergeAgentStats(ga4, late, today).agents!.peopleVsAgents["3m"];

            expect(weeks.points.find((point) => point.bucket === "202648")?.agents).toBeNull();
            expect(weeks.points.find((point) => point.bucket === "202649")?.agents).toBe(7);
        });

        it("splits the last three months by ISO week", () => {
            const weeks = mergeAgentStats(ga4, agents, today).agents!.peopleVsAgents["3m"];

            expect(weeks.granularity).toBe("week");
            expect(weeks.points.find((point) => point.bucket === "202648")).toEqual({
                bucket: "202648",
                people: 36,
                agents: 4,
            });
            expect(weeks.points.find((point) => point.bucket === "202649")).toEqual({
                bucket: "202649",
                people: 10,
                agents: 7,
            });
        });

        it("passes the family shares through", () => {
            const families = { since: "2026-12-05", byPeriod: { all: [], "12m": [], "3m": [] } };

            expect(mergeAgentStats(ga4, { ...agents, families }, today).agents!.families).toBe(families);
        });
    });
});
