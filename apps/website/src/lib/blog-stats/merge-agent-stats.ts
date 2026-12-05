import type {
    AgentAnalytics,
    AgentBucketCount,
    AgentStats,
    AnalyticsStats,
    DimensionCount,
    PeopleVsAgentsPoint,
    PeriodSeries,
} from "@/types/content/analytics-stats";
import { enumerateMonths, recentMonths, recentWeeks, toMonthKey } from "./periods";

export const agentAudienceLabel = "AI agents";

const DIMENSION_BREAKDOWN_LIMIT = 6;

const sortByUsers = (entries: DimensionCount[]): DimensionCount[] => [...entries].sort((a, b) => b.users - a.users);

const withAgentAudience = (everyone: DimensionCount[], agents: DimensionCount[]): DimensionCount[] => {
    const agentUsersByLabel = new Map(agents.map((entry) => [entry.label.trim().toLowerCase(), entry.users]));
    const agentUsers = agents.reduce((sum, entry) => sum + entry.users, 0);
    const people = everyone
        .map((entry) => ({
            label: entry.label,
            users: Math.max(0, entry.users - (agentUsersByLabel.get(entry.label.trim().toLowerCase()) ?? 0)),
        }))
        .filter((entry) => entry.users > 0);

    return sortByUsers(agentUsers > 0 ? [...people, { label: agentAudienceLabel, users: agentUsers }] : people);
};

const countsByBucket = (counts: AgentBucketCount[]): Map<string, AgentBucketCount> =>
    new Map(counts.map((count) => [count.bucket, count]));

const sumFetches = (counts: AgentBucketCount[]): number => counts.reduce((sum, count) => sum + count.agentFetches, 0);

const mergedViews = (
    views: Map<string, number>,
    agentCounts: Map<string, AgentBucketCount>,
): Map<string, number> => {
    const merged = new Map(views);

    agentCounts.forEach((count, bucket) => {
        merged.set(bucket, (merged.get(bucket) ?? 0) + count.agentFetches);
    });

    return merged;
};

const toSortedEntries = (views: Map<string, number>): [string, number][] =>
    [...views.entries()].sort(([a], [b]) => a.localeCompare(b));

const peopleVsAgentsPoints = (
    buckets: string[],
    views: Map<string, number>,
    agentCounts: Map<string, AgentBucketCount>,
): PeopleVsAgentsPoint[] =>
    buckets.map((bucket) => {
        const counts = agentCounts.get(bucket);
        const markdownViews = counts?.markdownViews ?? 0;

        return {
            bucket,
            people: Math.max(0, (views.get(bucket) ?? 0) - markdownViews),
            agents: markdownViews + (counts?.agentFetches ?? 0),
        };
    });

const firstAgentMonth = (monthly: AgentBucketCount[]): string | undefined =>
    monthly.find((count) => count.markdownViews + count.agentFetches > 0)?.bucket;

const buildPeopleVsAgents = (
    ga4: AnalyticsStats,
    agents: AgentStats,
    today: Date,
): AgentAnalytics["peopleVsAgents"] => {
    const monthViews = new Map(ga4.viewsPerMonth.map((entry) => [entry.month, entry.views]));
    const weekViews = new Map(ga4.viewsPerWeek.map((entry) => [entry.week, entry.views]));
    const monthly = countsByBucket(agents.monthly);
    const weekly = countsByBucket(agents.weekly);
    const first = firstAgentMonth(agents.monthly);
    const month = (points: PeopleVsAgentsPoint[]): PeriodSeries<PeopleVsAgentsPoint> => ({
        granularity: "month",
        points,
    });

    return {
        all: month(
            first ? peopleVsAgentsPoints(enumerateMonths(first, toMonthKey(today)), monthViews, monthly) : [],
        ),
        "12m": month(peopleVsAgentsPoints(recentMonths(today), monthViews, monthly)),
        "3m": { granularity: "week", points: peopleVsAgentsPoints(recentWeeks(today), weekViews, weekly) },
    };
};

export const mergeAgentStats = (
    ga4: AnalyticsStats,
    agents: AgentStats | null,
    today: Date = new Date(),
): { ga4: AnalyticsStats; agents: AgentAnalytics | null } => {
    if (agents === null) {
        return {
            ga4: {
                ...ga4,
                byBrowser: ga4.byBrowser.slice(0, DIMENSION_BREAKDOWN_LIMIT),
                byOs: ga4.byOs.slice(0, DIMENSION_BREAKDOWN_LIMIT),
            },
            agents: null,
        };
    }

    const monthViews = mergedViews(
        new Map(ga4.viewsPerMonth.map((entry) => [entry.month, entry.views])),
        countsByBucket(agents.monthly),
    );
    const weekViews = mergedViews(
        new Map(ga4.viewsPerWeek.map((entry) => [entry.week, entry.views])),
        countsByBucket(agents.weekly),
    );

    return {
        ga4: {
            ...ga4,
            totals: { ...ga4.totals, pageViews: ga4.totals.pageViews + sumFetches(agents.monthly) },
            viewsPerMonth: toSortedEntries(monthViews).map(([month, views]) => ({ month, views })),
            viewsPerWeek: toSortedEntries(weekViews).map(([week, views]) => ({ week, views })),
            byContinent: withAgentAudience(ga4.byContinent, agents.byContinent),
            byDevice: withAgentAudience(ga4.byDevice, agents.byDevice),
            byBrowser: withAgentAudience(ga4.byBrowser, agents.byBrowser).slice(0, DIMENSION_BREAKDOWN_LIMIT),
            byOs: withAgentAudience(ga4.byOs, agents.byOs).slice(0, DIMENSION_BREAKDOWN_LIMIT),
        },
        agents: {
            peopleVsAgents: buildPeopleVsAgents(ga4, agents, today),
            families: agents.families,
        },
    };
};
