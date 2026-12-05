import { getBlogStats } from "@/lib/blog-stats/blog-stats";
import { formatAnalyticsDate, formatAnalyticsMonth } from "@/lib/blog-stats/format-month";
import { markdownDocument } from "@/lib/mdx/markdown-document";
import type { AgentFamilyShare, AnalyticsData } from "@/types/content/analytics-stats";
import { slugs } from "@/types/configuration/slug";
import { siteMetadata } from "@/types/configuration/site-metadata";

const share = (fetches: number, total: number): number => (total > 0 ? Math.round((fetches / total) * 100) : 0);

const familyLine = (entry: AgentFamilyShare, total: number): string =>
    `- ${entry.family} (${entry.purpose}): ${entry.fetches} ${entry.fetches === 1 ? "fetch" : "fetches"}, ${share(entry.fetches, total)}%`;

const trafficMarkdown = ({ allTime, agents }: AnalyticsData): string => {
    const { totals } = allTime;
    const sections = [
        `## Traffic

- Page views: ${totals.pageViews} (people and AI agents)
- Users: ${totals.users}
- Sessions: ${totals.sessions}

Since June 2026 only visitors who accept cookies are counted. AI agents are counted on the server, as Agent Fetches.`,
    ];

    if (agents) {
        const months = agents.peopleVsAgents["12m"].points;
        const families = agents.families;

        sections.push(`## People vs AI agents, last 12 months

${months.map((point) => `- ${formatAnalyticsMonth(point.bucket)}: ${point.people} people, ${point.agents} AI agents`).join("\n")}`);

        if (families) {
            const entries = families.byPeriod.all;
            const total = entries.reduce((sum, entry) => sum + entry.fetches, 0);
            const since =
                families.since === ""
                    ? "No Agent Fetch recorded yet."
                    : `Since ${formatAnalyticsDate(families.since)}.`;

            sections.push(`## AI agents by family

${since}

${entries.length > 0 ? entries.map((entry) => familyLine(entry, total)).join("\n") : "- No Agent Fetches in this period."}`);
        }
    }

    return sections.join("\n\n");
};

export const blogStatsMarkdownFor = (analytics: AnalyticsData | null): string => {
    const { headline, postsPerYear, tagDistribution, externalAuthorDistribution } = getBlogStats();

    const body = `## Headline numbers

- Posts: ${headline.totalPosts}
- Words: ${headline.totalWords}
- Reading minutes: ${headline.totalReadingMinutes}
- Years active: ${headline.yearsActive}
- Authors: ${headline.authorCount}
- Tags: ${headline.tagCount}

## Posts per year

${postsPerYear.map((entry) => `- ${entry.year}: ${entry.count} ${entry.count === 1 ? "post" : "posts"}`).join("\n")}

## Top tags

${tagDistribution.map((entry) => `- ${entry.tag}: ${entry.count} ${entry.count === 1 ? "post" : "posts"}`).join("\n")}

## Posts per external authors

${externalAuthorDistribution.map((entry) => `- ${entry.author}: ${entry.count} ${entry.count === 1 ? "post" : "posts"}`).join("\n")}
${analytics ? `\n${trafficMarkdown(analytics)}\n` : ""}`;

    return markdownDocument({
        title: `Blog Stats — ${siteMetadata.title}`,
        description:
            "A look at the numbers behind this blog: how much has been written, how it has grown over the years, and who has been writing.",
        slug: slugs.blog.stats,
        body,
    });
};

export const blogStatsMarkdown = (): string => blogStatsMarkdownFor(null);
