import type { AgentPurpose } from "@/types/configuration/agent-fetch";

export interface AnalyticsTotals {
    pageViews: number;
    users: number;
    sessions: number;
}

export interface ViewsPerMonth {
    month: string;
    views: number;
}

export interface TopPost {
    path: string;
    title: string;
    views: number;
}

export interface DimensionCount {
    label: string;
    users: number;
}

export interface ViewsPerWeek {
    week: string;
    views: number;
}

export interface AnalyticsStats {
    totals: AnalyticsTotals;
    viewsPerMonth: ViewsPerMonth[];
    viewsPerWeek: ViewsPerWeek[];
    topPosts: TopPost[];
    byContinent: DimensionCount[];
    byDevice: DimensionCount[];
    byBrowser: DimensionCount[];
    byOs: DimensionCount[];
    since: string;
}

export interface CumulativeAnchor {
    month: string;
    total: number;
}

export interface HistoricalAnalytics {
    window: { start: string; end: string };
    totals: AnalyticsTotals;
    byContinent: DimensionCount[];
    byDevice: DimensionCount[];
    pageViewsCumulativeAnchors: CumulativeAnchor[];
}

export const statsPeriods = ["all", "12m", "3m"] as const;

export type StatsPeriod = (typeof statsPeriods)[number];

export type BucketGranularity = "month" | "week";

export interface PeriodSeries<Point> {
    granularity: BucketGranularity;
    points: Point[];
}

export type ByPeriod<T> = Record<StatsPeriod, T>;

export interface ViewsPoint {
    bucket: string;
    estimated: number | null;
    live: number | null;
}

export interface AgentBucketCount {
    bucket: string;
    markdownViews: number;
    agentFetches: number;
}

export interface AgentFamilyShare {
    family: string;
    purpose: AgentPurpose;
    fetches: number;
}

export interface AgentFamilies {
    since: string;
    byPeriod: ByPeriod<AgentFamilyShare[]>;
}

export interface AgentStats {
    users: number;
    monthly: AgentBucketCount[];
    weekly: AgentBucketCount[];
    byContinent: DimensionCount[];
    byDevice: DimensionCount[];
    byBrowser: DimensionCount[];
    byOs: DimensionCount[];
    families: AgentFamilies | null;
}

export interface PeopleVsAgentsPoint {
    bucket: string;
    people: number;
    agents: number | null;
}

export interface AgentAnalytics {
    peopleVsAgents: ByPeriod<PeriodSeries<PeopleVsAgentsPoint>>;
    families: AgentFamilies | null;
}

export interface AllTimeAnalytics {
    totals: AnalyticsTotals;
    byContinent: DimensionCount[];
    byDevice: DimensionCount[];
    historicalWindow: { start: string; end: string };
    hasGa4: boolean;
    pageViewsTimeline: ByPeriod<PeriodSeries<ViewsPoint>>;
}

export interface AnalyticsData {
    allTime: AllTimeAnalytics;
    ga4: AnalyticsStats | null;
    agents: AgentAnalytics | null;
}
