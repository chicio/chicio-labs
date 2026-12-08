import type { protos } from "@google-analytics/data";
import { agentFetchEventName, agentFetchParams } from "@/types/configuration/agent-fetch";
import { type AudienceDimension, audienceDimensions } from "@/types/content/analytics-archive";
import { monthDateRange } from "./archive-months";

export type FilterExpression = protos.google.analytics.data.v1beta.IFilterExpression;
export type ArchiveRequest = Omit<protos.google.analytics.data.v1beta.IRunReportRequest, "property">;

export interface ReportSpec {
    dimensions: string[];
    metrics: string[];
    dimensionFilter?: FilterExpression;
}

export interface MonthReportSpecs {
    totals: ReportSpec;
    daily: ReportSpec;
    pages: ReportSpec;
    pageAgentFetches: ReportSpec;
    breakdowns: Record<AudienceDimension, { people: ReportSpec; agents: ReportSpec }>;
    agentFetches: ReportSpec;
}

export const REPORT_ROW_LIMIT = 100_000;
export const MARKDOWN_CONTENT_TYPE = "markdown";

const exactMatch = (fieldName: string, value: string): FilterExpression => ({
    filter: { fieldName, stringFilter: { matchType: "EXACT", value } },
});

const agentFetchFilter: FilterExpression = exactMatch("eventName", agentFetchEventName);

const agentEventsFilter: FilterExpression = {
    orGroup: { expressions: [exactMatch("contentType", MARKDOWN_CONTENT_TYPE), agentFetchFilter] },
};

const peopleFilter: FilterExpression = { notExpression: agentEventsFilter };

const HOST_NAME_DIMENSION = "hostName";

const breakdownSpec = (dimension: AudienceDimension) => ({
    people: {
        dimensions: [dimension, HOST_NAME_DIMENSION],
        metrics: ["totalUsers"],
        dimensionFilter: peopleFilter,
    },
    agents: {
        dimensions: [dimension, HOST_NAME_DIMENSION],
        metrics: ["totalUsers"],
        dimensionFilter: agentEventsFilter,
    },
});

export const monthReportSpecs = (): MonthReportSpecs => ({
    totals: { dimensions: [], metrics: ["screenPageViews", "totalUsers", "sessions", "eventCount"] },
    daily: {
        dimensions: ["date", "eventName", "contentType", HOST_NAME_DIMENSION],
        metrics: ["screenPageViews", "sessions", "eventCount"],
    },
    pages: { dimensions: ["pagePath", "contentType", HOST_NAME_DIMENSION], metrics: ["screenPageViews"] },
    pageAgentFetches: { dimensions: ["pagePath"], metrics: ["eventCount"], dimensionFilter: agentFetchFilter },
    breakdowns: Object.fromEntries(
        audienceDimensions.map((dimension) => [dimension, breakdownSpec(dimension)]),
    ) as MonthReportSpecs["breakdowns"],
    agentFetches: {
        dimensions: [`customEvent:${agentFetchParams.agentFamily}`, `customEvent:${agentFetchParams.agentPurpose}`],
        metrics: ["eventCount"],
        dimensionFilter: agentFetchFilter,
    },
});

export const toArchiveRequest = (spec: ReportSpec, month: string): ArchiveRequest => ({
    dateRanges: [monthDateRange(month)],
    dimensions: spec.dimensions.map((name) => ({ name })),
    metrics: spec.metrics.map((name) => ({ name })),
    ...(spec.dimensionFilter ? { dimensionFilter: spec.dimensionFilter } : {}),
    limit: REPORT_ROW_LIMIT,
});
