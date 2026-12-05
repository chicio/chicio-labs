import type { protos } from "@google-analytics/data";

export type AnalyticsRow = protos.google.analytics.data.v1beta.IRow;

export const parseMetricValue = (row: AnalyticsRow | undefined, index: number): number => {
    const raw = row?.metricValues?.[index]?.value;

    return raw ? Number(raw) : 0;
};

export const dimensionValue = (row: AnalyticsRow, index: number): string => row.dimensionValues?.[index]?.value ?? "";
