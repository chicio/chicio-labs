import { posts } from "@/lib/content/posts/posts";
import {
    AnalyticsData,
    AnalyticsStats,
    AnalyticsTotals,
    DimensionCount,
    TopPost,
    ViewsPerMonth,
    ViewsPerWeek,
} from "@/types/content/analytics-stats";
import { createAnalyticsClient, LIFETIME_START_DATE, TODAY } from "./analytics-client";
import { getAgentStats, normalizeContinent } from "./agent-analytics";
import { mergeAllTime } from "./merge-analytics";
import { mergeAgentStats } from "./merge-agent-stats";
import { HISTORICAL_ANALYTICS } from "./historical-analytics";
import { toDateString, weeklyWindowStart } from "./periods";
import { allOf, onProductionHosts, withoutAnonymousPageViews } from "./report-filters";
import { type AnalyticsRow, dimensionValue, parseMetricValue } from "./report-rows";

const TOP_POSTS_LIMIT = 20;
const TOP_POSTS_FETCH_LIMIT = 250;
const DIMENSION_FETCH_LIMIT = 25;
const POST_PATH_REGEX = "^/(blog/post/)?[0-9]{4}/[0-9]{2}/[0-9]{2}/[^/]+/?$";
const peopleOnProductionHosts = allOf(onProductionHosts, withoutAnonymousPageViews);

export interface PostRef {
    title: string;
    url: string;
}

export const mapTotals = (
    pageViewsRows: AnalyticsRow[] | null | undefined,
    visitorsRows: AnalyticsRow[] | null | undefined,
): AnalyticsTotals => {
    const visitors = visitorsRows?.[0];

    return {
        pageViews: parseMetricValue(pageViewsRows?.[0], 0),
        users: parseMetricValue(visitors, 0),
        sessions: parseMetricValue(visitors, 1),
    };
};

export const mapViewsPerMonth = (rows: AnalyticsRow[] | null | undefined): ViewsPerMonth[] =>
    (rows ?? [])
        .map((row) => ({
            month: row.dimensionValues?.[0]?.value ?? "",
            views: parseMetricValue(row, 0),
        }))
        .filter((entry) => entry.month !== "")
        .sort((a, b) => a.month.localeCompare(b.month));

export const mapViewsPerWeek = (rows: AnalyticsRow[] | null | undefined): ViewsPerWeek[] =>
    (rows ?? [])
        .map((row) => ({
            week: dimensionValue(row, 0),
            views: parseMetricValue(row, 0),
        }))
        .filter((entry) => entry.week !== "")
        .sort((a, b) => a.week.localeCompare(b.week));

export const normalizePostPathKey = (path: string): string =>
    path
        .replace(/^\/blog\/post/, "")
        .replace(/^\//, "")
        .replace(/\/$/, "");

export const aggregateTopPosts = (
    rows: AnalyticsRow[] | null | undefined,
    resolvePost: (key: string) => PostRef | null,
    limit: number = TOP_POSTS_LIMIT,
): TopPost[] => {
    const viewsByKey = new Map<string, number>();

    (rows ?? []).forEach((row) => {
        const path = row.dimensionValues?.[0]?.value ?? "";

        if (path === "") {
            return;
        }

        const key = normalizePostPathKey(path);
        viewsByKey.set(key, (viewsByKey.get(key) ?? 0) + parseMetricValue(row, 0));
    });

    return [...viewsByKey.entries()]
        .map(([key, views]) => {
            const post = resolvePost(key);

            return post ? { path: post.url, title: post.title, views } : null;
        })
        .filter((entry): entry is TopPost => entry !== null)
        .sort((a, b) => b.views - a.views)
        .slice(0, limit);
};

export const mapDimensionCounts = (
    rows: AnalyticsRow[] | null | undefined,
    normalize: (label: string) => string = (label) => label,
): DimensionCount[] =>
    (rows ?? [])
        .map((row) => ({
            label: normalize(row.dimensionValues?.[0]?.value ?? ""),
            users: parseMetricValue(row, 0),
        }))
        .filter((entry) => entry.label !== "");

export const mapReportsToAnalyticsStats = (
    pageViewsRows: AnalyticsRow[] | null | undefined,
    visitorsRows: AnalyticsRow[] | null | undefined,
    viewsPerMonthRows: AnalyticsRow[] | null | undefined,
    topPostsRows: AnalyticsRow[] | null | undefined,
    continentRows: AnalyticsRow[] | null | undefined,
    deviceRows: AnalyticsRow[] | null | undefined,
    browserRows: AnalyticsRow[] | null | undefined,
    osRows: AnalyticsRow[] | null | undefined,
    viewsPerWeekRows: AnalyticsRow[] | null | undefined,
    resolvePost: (key: string) => PostRef | null,
): AnalyticsStats => {
    const viewsPerMonth = mapViewsPerMonth(viewsPerMonthRows);

    return {
        totals: mapTotals(pageViewsRows, visitorsRows),
        viewsPerMonth,
        viewsPerWeek: mapViewsPerWeek(viewsPerWeekRows),
        topPosts: aggregateTopPosts(topPostsRows, resolvePost),
        byContinent: mapDimensionCounts(continentRows, normalizeContinent),
        byDevice: mapDimensionCounts(deviceRows),
        byBrowser: mapDimensionCounts(browserRows),
        byOs: mapDimensionCounts(osRows),
        since: viewsPerMonth[0]?.month ?? "",
    };
};

const buildPostResolver = (): ((key: string) => PostRef | null) => {
    const byKey = new Map(
        posts
            .list()
            .map((post) => [
                normalizePostPathKey(post.slug.formatted),
                { title: post.frontmatter.title, url: post.slug.formatted },
            ]),
    );

    return (key: string): PostRef | null => byKey.get(key) ?? null;
};

export const getAnalyticsStats = async (today: Date = new Date()): Promise<AnalyticsStats | null> => {
    try {
        const { client, property } = createAnalyticsClient();
        const dateRanges = [{ startDate: LIFETIME_START_DATE, endDate: TODAY }];

        const [pageViewsResponse] = await client.runReport({
            property,
            dateRanges,
            metrics: [{ name: "screenPageViews" }],
            dimensionFilter: onProductionHosts,
        });

        const [visitorsResponse] = await client.runReport({
            property,
            dateRanges,
            metrics: [{ name: "totalUsers" }, { name: "sessions" }],
            dimensionFilter: peopleOnProductionHosts,
        });

        const [viewsPerMonthResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "yearMonth" }],
            metrics: [{ name: "screenPageViews" }],
            dimensionFilter: onProductionHosts,
            orderBys: [{ dimension: { dimensionName: "yearMonth" } }],
        });

        const [topPostsResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "pagePath" }],
            metrics: [{ name: "screenPageViews" }],
            dimensionFilter: allOf(onProductionHosts, {
                filter: {
                    fieldName: "pagePath",
                    stringFilter: { matchType: "FULL_REGEXP", value: POST_PATH_REGEX },
                },
            }),
            orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
            limit: TOP_POSTS_FETCH_LIMIT,
        });

        const [continentResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "continent" }],
            metrics: [{ name: "totalUsers" }],
            dimensionFilter: peopleOnProductionHosts,
            orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
        });

        const [deviceResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "deviceCategory" }],
            metrics: [{ name: "totalUsers" }],
            dimensionFilter: peopleOnProductionHosts,
            orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
        });

        const [browserResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "browser" }],
            metrics: [{ name: "totalUsers" }],
            dimensionFilter: peopleOnProductionHosts,
            orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
            limit: DIMENSION_FETCH_LIMIT,
        });

        const [osResponse] = await client.runReport({
            property,
            dateRanges,
            dimensions: [{ name: "operatingSystem" }],
            metrics: [{ name: "totalUsers" }],
            dimensionFilter: peopleOnProductionHosts,
            orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
            limit: DIMENSION_FETCH_LIMIT,
        });

        const [viewsPerWeekResponse] = await client.runReport({
            property,
            dateRanges: [{ startDate: toDateString(weeklyWindowStart(today)), endDate: TODAY }],
            dimensions: [{ name: "isoYearIsoWeek" }],
            metrics: [{ name: "screenPageViews" }],
            dimensionFilter: onProductionHosts,
            orderBys: [{ dimension: { dimensionName: "isoYearIsoWeek" } }],
        });

        return mapReportsToAnalyticsStats(
            pageViewsResponse.rows,
            visitorsResponse.rows,
            viewsPerMonthResponse.rows,
            topPostsResponse.rows,
            continentResponse.rows,
            deviceResponse.rows,
            browserResponse.rows,
            osResponse.rows,
            viewsPerWeekResponse.rows,
            buildPostResolver(),
        );
    } catch (error) {
        console.error("GA4 analytics fetch failed; falling back to historical-only:", error);

        return null;
    }
};

const getAgentStatsFor = async (today: Date) => {
    try {
        const { client, property } = createAnalyticsClient();

        return await getAgentStats(client, property, today);
    } catch (error) {
        console.error("GA4 agent client failed; hiding the AI agent charts:", error);

        return null;
    }
};

export const getAnalyticsData = async (today: Date = new Date()): Promise<AnalyticsData> => {
    const people = await getAnalyticsStats(today);

    if (people === null) {
        return { allTime: mergeAllTime(HISTORICAL_ANALYTICS, null, today), ga4: null, agents: null };
    }

    const { ga4, agents } = mergeAgentStats(people, await getAgentStatsFor(today), today);

    return { allTime: mergeAllTime(HISTORICAL_ANALYTICS, ga4, today), ga4, agents };
};
