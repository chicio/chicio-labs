import { describe, it, expect, vi } from "vitest";

const { mockGetBlogStats } = vi.hoisted(() => ({ mockGetBlogStats: vi.fn() }));

vi.mock("@/lib/blog-stats/blog-stats", () => ({ getBlogStats: mockGetBlogStats }));

import { blogStatsMarkdown, blogStatsMarkdownFor } from "./blog-stats-markdown";
import type { AnalyticsData } from "@/types/content/analytics-stats";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

const blogStats = {
    headline: {
        totalPosts: 42,
        totalWords: 1000,
        totalReadingMinutes: 30,
        yearsActive: 6,
        authorCount: 3,
        tagCount: 15,
    },
    postsPerYear: [{ year: 2024, count: 5 }],
    tagDistribution: [{ tag: "react", count: 8 }],
    externalAuthorDistribution: [{ author: "Jane Doe", count: 2 }],
};

const emptyPeriod = { granularity: "month" as const, points: [] };

const analytics: AnalyticsData = {
    allTime: {
        totals: { pageViews: 1234, users: 567, sessions: 890 },
        byContinent: [],
        byDevice: [],
        historicalWindow: { start: "May 2017", end: "May 2021" },
        hasGa4: true,
        pageViewsTimeline: { all: emptyPeriod, "12m": emptyPeriod, "3m": emptyPeriod },
    },
    ga4: null,
    agents: {
        peopleVsAgents: {
            all: emptyPeriod,
            "12m": {
                granularity: "month",
                points: [
                    { bucket: "202611", people: 300, agents: 20 },
                    { bucket: "202612", people: 50, agents: 7 },
                ],
            },
            "3m": { granularity: "week", points: [] },
        },
        families: {
            since: "2026-12-05",
            byPeriod: {
                all: [
                    { family: "ClaudeBot", purpose: "training", fetches: 3 },
                    { family: "curl", purpose: "tool", fetches: 1 },
                ],
                "12m": [],
                "3m": [],
            },
        },
    },
};

describe("blogStatsMarkdown", () => {
    it("renders the canonical header with headline/year/tag/author sections", () => {
        mockGetBlogStats.mockReturnValue(blogStats);

        const result = blogStatsMarkdown();

        expect(result).toContain(`# Blog Stats — ${siteMetadata.title}`);
        expect(result).toContain(`**URL:** ${siteMetadata.siteUrl}${slugs.blog.stats}`);
        expect(result).toContain("## Headline numbers");
        expect(result).toContain("- Posts: 42");
        expect(result).toContain("## Posts per year");
        expect(result).toContain("- 2024: 5 posts");
        expect(result).toContain("## Top tags");
        expect(result).toContain("- react: 8 posts");
        expect(result).toContain("## Posts per external authors");
        expect(result).toContain("- Jane Doe: 2 posts");
    });

    describe("traffic", () => {
        it("adds no traffic section when no analytics are given", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            expect(blogStatsMarkdown()).not.toContain("## Traffic");
        });

        it("states the totals as people plus AI agents and the cookie rule", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            const result = blogStatsMarkdownFor(analytics);

            expect(result).toContain("## Traffic");
            expect(result).toContain("- Page views: 1234 (people and AI agents)");
            expect(result).toContain("Since June 2026 only visitors who accept cookies are counted.");
        });

        it("lists people and AI agents per month for the last 12 months", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            const result = blogStatsMarkdownFor(analytics);

            expect(result).toContain("## People vs AI agents, last 12 months");
            expect(result).toContain("- November 2026: 300 people, 20 AI agents");
            expect(result).toContain("- December 2026: 50 people, 7 AI agents");
        });

        it("lists each Agent Family's share of Agent Fetches since the first one", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            const result = blogStatsMarkdownFor(analytics);

            expect(result).toContain("Since 5 December 2026.");
            expect(result).toContain("- ClaudeBot (training): 3 fetches, 75%");
            expect(result).toContain("- curl (tool): 1 fetch, 25%");
        });

        it("leaves the agent sections out when the agent reports are unavailable", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            const result = blogStatsMarkdownFor({ ...analytics, agents: null });

            expect(result).toContain("## Traffic");
            expect(result).not.toContain("People vs AI agents");
            expect(result).not.toContain("AI agents by family");
        });

        it("leaves the family section out when the family dimensions are unavailable", () => {
            mockGetBlogStats.mockReturnValue(blogStats);

            const result = blogStatsMarkdownFor({ ...analytics, agents: { ...analytics.agents!, families: null } });

            expect(result).toContain("People vs AI agents");
            expect(result).not.toContain("AI agents by family");
        });
    });
});
