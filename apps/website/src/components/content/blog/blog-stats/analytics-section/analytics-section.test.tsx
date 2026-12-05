import { describe, it, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AnalyticsSection } from "./index";
import type {
    AgentAnalytics,
    AllTimeAnalytics,
    AnalyticsStats,
    PeriodSeries,
    ViewsPoint,
} from "@/types/content/analytics-stats";

const series = (points: ViewsPoint[], granularity: "month" | "week" = "month"): PeriodSeries<ViewsPoint> => ({
    granularity,
    points,
});

const allTime: AllTimeAnalytics = {
    totals: { pageViews: 12345, users: 6789, sessions: 8000 },
    byContinent: [
        { label: "Europe", users: 4000 },
        { label: "Americas", users: 2000 },
    ],
    byDevice: [
        { label: "Desktop", users: 5000 },
        { label: "Mobile", users: 1500 },
    ],
    historicalWindow: { start: "May 2017", end: "May 2021" },
    hasGa4: true,
    pageViewsTimeline: {
        all: series([
            { bucket: "201705", estimated: 100, live: null },
            { bucket: "202105", estimated: 6000, live: 6000 },
            { bucket: "202401", estimated: null, live: 500 },
            { bucket: "202402", estimated: null, live: 700 },
        ]),
        "12m": series([{ bucket: "202402", estimated: null, live: 700 }]),
        "3m": series([{ bucket: "202649", estimated: null, live: 70 }], "week"),
    },
};

const agents: AgentAnalytics = {
    peopleVsAgents: {
        all: {
            granularity: "month",
            points: [
                { bucket: "202604", people: 70, agents: null },
                { bucket: "202605", people: 80, agents: 20 },
                { bucket: "202606", people: 90, agents: 30 },
            ],
        },
        "12m": { granularity: "month", points: [{ bucket: "202606", people: 90, agents: 30 }] },
        "3m": { granularity: "week", points: [] },
    },
    families: {
        since: "2026-12-05",
        byPeriod: {
            all: [{ family: "ClaudeBot", purpose: "training", fetches: 4 }],
            "12m": [{ family: "ClaudeBot", purpose: "training", fetches: 4 }],
            "3m": [],
        },
    },
};

const ga4: AnalyticsStats = {
    totals: { pageViews: 2345, users: 789, sessions: 900 },
    viewsPerMonth: [
        { month: "202401", views: 500 },
        { month: "202402", views: 700 },
    ],
    viewsPerWeek: [],
    topPosts: [{ path: "/blog/post/2024/01/01/my-post", title: "My Post", views: 300 }],
    byContinent: [{ label: "Europe", users: 100 }],
    byDevice: [{ label: "desktop", users: 80 }],
    byBrowser: [{ label: "Chrome", users: 90 }],
    byOs: [{ label: "Macintosh", users: 70 }],
    since: "202401",
};

describe("AnalyticsSection", () => {
    describe("render", () => {
        it("renders the all-time totals even when GA4 is absent (stub mode)", () => {
            render(<AnalyticsSection allTime={{ ...allTime, hasGa4: false }} ga4={null} agents={null} />);

            expect(screen.getByText("Page views").previousElementSibling).toHaveTextContent("12,345");
            expect(screen.getByText("Users").previousElementSibling).toHaveTextContent("6,789");
            expect(screen.getByText("Sessions").previousElementSibling).toHaveTextContent("8,000");
        });

        it("renders the all-time breakdown headings", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByRole("heading", { level: 2, name: "Traffic" })).toBeInTheDocument();
            expect(screen.getByRole("heading", { level: 2, name: "Users by continent" })).toBeInTheDocument();
            expect(screen.getByRole("heading", { level: 2, name: "Users by device" })).toBeInTheDocument();
        });

        it("always renders Views over time but hides Top posts when GA4 is absent", () => {
            render(<AnalyticsSection allTime={{ ...allTime, hasGa4: false }} ga4={null} agents={null} />);

            expect(screen.getByRole("heading", { level: 2, name: "Views over time" })).toBeInTheDocument();
            expect(screen.queryByRole("heading", { level: 2, name: "Top posts by views" })).not.toBeInTheDocument();
        });

        it("shows Top posts and the live-since caption when GA4 is present", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByRole("heading", { level: 2, name: "Views over time" })).toBeInTheDocument();
            expect(screen.getByRole("heading", { level: 2, name: "Top posts by views" })).toBeInTheDocument();
            expect(screen.getByText(/live GA4 data since January 2024/)).toBeInTheDocument();
        });

        it("notes the estimate is UA-only when GA4 is absent", () => {
            render(<AnalyticsSection allTime={{ ...allTime, hasGa4: false }} ga4={null} agents={null} />);

            expect(screen.getByText(/estimated from Universal Analytics \(May 2017 – May 2021\)/)).toBeInTheDocument();
        });

        it("notes totals combine both eras when GA4 is present", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByText(/combine live GA4 data with estimated Universal Analytics/)).toBeInTheDocument();
        });
    });

    describe("agent charts", () => {
        it("renders People vs AI agents and AI agents by family when the agent reports are available", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByRole("heading", { level: 2, name: "People vs AI agents" })).toBeInTheDocument();
            expect(screen.getByRole("heading", { level: 2, name: "AI agents by family" })).toBeInTheDocument();
        });

        it("says the series starts with GA4, since when AI agents are counted and since which day the families are", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(
                screen.getByText(
                    /split into people and AI agents, starting with GA4 in January 2024\. AI agents are counted since May 2026\./,
                ),
            ).toBeInTheDocument();
            expect(screen.queryByText(/The bar is the total/)).not.toBeInTheDocument();
            expect(screen.getByText(/Counted since 5 December 2026/)).toBeInTheDocument();
        });

        it("says only cookie-accepting visitors are counted on every chart with people in it", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getAllByText(/Since June 2026 only visitors who accept cookies are counted\./)).toHaveLength(
                2,
            );
        });

        it("hides both agent charts with a note when the agent reports failed, leaving the people charts", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={null} />);

            expect(screen.queryByRole("heading", { level: 2, name: "People vs AI agents" })).not.toBeInTheDocument();
            expect(screen.queryByRole("heading", { level: 2, name: "AI agents by family" })).not.toBeInTheDocument();
            expect(screen.getByText("The AI agent charts are not available right now.")).toBeInTheDocument();
            expect(screen.getByRole("heading", { level: 2, name: "Views over time" })).toBeInTheDocument();
        });

        it("hides only the family chart, with a note, when the family dimensions are unavailable", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={{ ...agents, families: null }} />);

            expect(screen.getByRole("heading", { level: 2, name: "People vs AI agents" })).toBeInTheDocument();
            expect(screen.queryByRole("heading", { level: 2, name: "AI agents by family" })).not.toBeInTheDocument();
            expect(screen.getByText("The AI agents by family chart is not available right now.")).toBeInTheDocument();
        });

        it("notes that AI agents appear as one entry in the audience charts", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(
                screen.getByText(/How readers browse the blog\. AI agents appear as one entry\./),
            ).toBeInTheDocument();
        });

        it("notes that the totals include AI agents", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByText(/include AI agents \(Agent Fetches\)/)).toBeInTheDocument();
        });
    });

    describe("period selector", () => {
        it("offers a period selector on each of the three time charts", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getByRole("button", { name: "All time" })).toBeInTheDocument();
            expect(screen.getAllByRole("button", { name: "12 months" })).toHaveLength(3);
            expect(screen.getAllByRole("button", { name: "3 months" })).toHaveLength(3);
        });

        it("has no selector on Views over time when GA4 is absent", () => {
            render(<AnalyticsSection allTime={{ ...allTime, hasGa4: false }} ga4={null} agents={null} />);

            expect(screen.queryByRole("button", { name: "All time" })).not.toBeInTheDocument();
        });

        it("switches only its own chart to the selected period", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.queryByText("No traffic has been recorded in this period yet.")).toBeNull();
            expect(screen.queryByText("No Agent Fetches have been recorded in this period yet.")).toBeNull();

            const threeMonths = screen.getAllByRole("button", { name: "3 months" });
            fireEvent.click(threeMonths[1]);

            expect(screen.getByText("No traffic has been recorded in this period yet.")).toBeInTheDocument();
            expect(screen.queryByText("No Agent Fetches have been recorded in this period yet.")).toBeNull();

            fireEvent.click(threeMonths[2]);

            expect(screen.getByText("No Agent Fetches have been recorded in this period yet.")).toBeInTheDocument();
        });

        it("redraws a chart from scratch when its period changes", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            const switcher = screen.getAllByRole("button", { name: "12 months" })[1];
            let panel = switcher.parentElement;

            while (panel && !panel.querySelector(".recharts-responsive-container")) {
                panel = panel.parentElement;
            }

            const before = panel?.querySelector(".recharts-responsive-container");

            fireEvent.click(switcher);

            const after = panel?.querySelector(".recharts-responsive-container");

            expect(before).not.toBeNull();
            expect(after).toBeInTheDocument();
            expect(before?.isConnected).toBe(false);
        });

        it("centres the period selector above the chart", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            expect(screen.getAllByRole("button", { name: "3 months" })[1].closest(".justify-center")).not.toBeNull();
        });

        it("returns to the full range when All is selected again", () => {
            render(<AnalyticsSection allTime={allTime} ga4={ga4} agents={agents} />);

            fireEvent.click(screen.getAllByRole("button", { name: "3 months" })[1]);
            fireEvent.click(screen.getAllByRole("button", { name: "All" })[0]);

            expect(screen.queryByText("No traffic has been recorded in this period yet.")).toBeNull();
        });
    });
});
