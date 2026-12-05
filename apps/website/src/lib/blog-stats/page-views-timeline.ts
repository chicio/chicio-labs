import type {
    AnalyticsStats,
    ByPeriod,
    HistoricalAnalytics,
    PeriodSeries,
    ViewsPoint,
} from "@/types/content/analytics-stats";
import { enumerateMonths, recentMonths, recentWeeks } from "./periods";

const livePointsFor = (buckets: string[], viewsByBucket: Map<string, number>): ViewsPoint[] =>
    buckets.map((bucket) => ({ bucket, estimated: null, live: viewsByBucket.get(bucket) ?? 0 }));

const buildAllTimePoints = (historical: HistoricalAnalytics, ga4: AnalyticsStats | null): ViewsPoint[] => {
    const livePoints: ViewsPoint[] = [...(ga4?.viewsPerMonth ?? [])]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((entry) => ({ bucket: entry.month, estimated: null, live: entry.views }));

    const anchors = historical.pageViewsCumulativeAnchors;

    if (anchors.length === 0) {
        return livePoints;
    }

    const total = anchors[anchors.length - 1].total;
    const months = enumerateMonths(anchors[0].month, anchors[anchors.length - 1].month);
    const count = months.length;

    const estimatedPoints: ViewsPoint[] = months.map((bucket, index) => ({
        bucket,
        estimated: Math.round((2 * total * (index + 1)) / (count * (count + 1))),
        live: null,
    }));

    if (livePoints.length > 0) {
        const bridge = estimatedPoints[estimatedPoints.length - 1];
        estimatedPoints[estimatedPoints.length - 1] = { ...bridge, live: bridge.estimated };
    }

    return [...estimatedPoints, ...livePoints].sort((a, b) => a.bucket.localeCompare(b.bucket));
};

export const buildPageViewsTimeline = (
    historical: HistoricalAnalytics,
    ga4: AnalyticsStats | null,
    today: Date = new Date(),
): ByPeriod<PeriodSeries<ViewsPoint>> => {
    const byMonth = new Map((ga4?.viewsPerMonth ?? []).map((entry) => [entry.month, entry.views]));
    const byWeek = new Map((ga4?.viewsPerWeek ?? []).map((entry) => [entry.week, entry.views]));

    return {
        all: { granularity: "month", points: buildAllTimePoints(historical, ga4) },
        "12m": { granularity: "month", points: ga4 ? livePointsFor(recentMonths(today), byMonth) : [] },
        "3m": { granularity: "week", points: ga4 ? livePointsFor(recentWeeks(today), byWeek) : [] },
    };
};
