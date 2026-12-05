import type { protos } from "@google-analytics/data";
import {
    agentFetchEventName,
    agentFetchParams,
    agentPurposes,
    type AgentPurpose,
    otherAgentFamily,
} from "@/types/configuration/agent-fetch";
import type {
    AgentBucketCount,
    AgentFamilies,
    AgentFamilyShare,
    AgentStats,
    DimensionCount,
} from "@/types/content/analytics-stats";
import { type AnalyticsClient, LIFETIME_START_DATE, TODAY } from "./analytics-client";
import { recentMonths, toDateString, weeklyWindowStart } from "./periods";
import { type AnalyticsRow, dimensionValue, parseMetricValue } from "./report-rows";

type FilterExpression = protos.google.analytics.data.v1beta.IFilterExpression;

const MARKDOWN_CONTENT_TYPE = "markdown";
const LEGACY_MARKDOWN_EVENT = "page_view";
const DIMENSION_FETCH_LIMIT = 25;
const GA_UNSET_VALUE = "(not set)";
const FAMILY_DIMENSION = `customEvent:${agentFetchParams.agentFamily}`;
const PURPOSE_DIMENSION = `customEvent:${agentFetchParams.agentPurpose}`;

const exactMatch = (fieldName: string, value: string): FilterExpression => ({
    filter: { fieldName, stringFilter: { matchType: "EXACT", value } },
});

const agentFetchFilter: FilterExpression = exactMatch("eventName", agentFetchEventName);

const agentEventsFilter: FilterExpression = {
    orGroup: { expressions: [exactMatch("contentType", MARKDOWN_CONTENT_TYPE), agentFetchFilter] },
};

export const normalizeContinent = (label: string): string => (label === GA_UNSET_VALUE ? "Unknown" : label);

export const mapAgentBucketCounts = (rows: AnalyticsRow[] | null | undefined): AgentBucketCount[] => {
    const byBucket = new Map<string, AgentBucketCount>();

    (rows ?? []).forEach((row) => {
        const bucket = dimensionValue(row, 0);
        const eventName = dimensionValue(row, 1);

        if (bucket === "" || (eventName !== LEGACY_MARKDOWN_EVENT && eventName !== agentFetchEventName)) {
            return;
        }

        const entry = byBucket.get(bucket) ?? { bucket, markdownViews: 0, agentFetches: 0 };
        const count = parseMetricValue(row, 0);

        if (eventName === agentFetchEventName) {
            entry.agentFetches += count;
        } else {
            entry.markdownViews += count;
        }

        byBucket.set(bucket, entry);
    });

    return [...byBucket.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
};

interface FamilyRow {
    bucket: string;
    family: string;
    purpose: AgentPurpose;
    fetches: number;
}

const toFamily = (value: string): string => (value === "" || value === GA_UNSET_VALUE ? otherAgentFamily : value);

const toPurpose = (value: string): AgentPurpose =>
    (agentPurposes as readonly string[]).includes(value) ? (value as AgentPurpose) : "tool";

export const mapFamilyRows = (rows: AnalyticsRow[] | null | undefined): FamilyRow[] =>
    (rows ?? [])
        .map((row) => ({
            bucket: dimensionValue(row, 0),
            family: toFamily(dimensionValue(row, 1)),
            purpose: toPurpose(dimensionValue(row, 2)),
            fetches: parseMetricValue(row, 0),
        }))
        .filter((entry) => entry.bucket !== "");

export const shareByFamily = (rows: FamilyRow[]): AgentFamilyShare[] => {
    const byFamily = new Map<string, AgentFamilyShare>();

    rows.forEach((row) => {
        const entry = byFamily.get(row.family) ?? { family: row.family, purpose: row.purpose, fetches: 0 };
        entry.fetches += row.fetches;
        byFamily.set(row.family, entry);
    });

    return [...byFamily.values()].sort((a, b) => b.fetches - a.fetches || a.family.localeCompare(b.family));
};

export const toIsoDate = (gaDate: string): string =>
    /^\d{8}$/.test(gaDate) ? `${gaDate.slice(0, 4)}-${gaDate.slice(4, 6)}-${gaDate.slice(6, 8)}` : "";

export const buildAgentFamilies = (
    monthlyRows: FamilyRow[],
    weeklyRows: FamilyRow[],
    firstFetchDate: string,
    today: Date,
): AgentFamilies => {
    const recent = new Set(recentMonths(today));

    return {
        since: firstFetchDate,
        byPeriod: {
            all: shareByFamily(monthlyRows),
            "12m": shareByFamily(monthlyRows.filter((row) => recent.has(row.bucket))),
            "3m": shareByFamily(weeklyRows),
        },
    };
};

const mapAgentDimension = (
    rows: AnalyticsRow[] | null | undefined,
    normalize: (label: string) => string = (label) => label,
): DimensionCount[] =>
    (rows ?? [])
        .map((row) => ({ label: normalize(dimensionValue(row, 0)), users: parseMetricValue(row, 0) }))
        .filter((entry) => entry.label !== "");

const getAgentFamilies = async (
    client: AnalyticsClient,
    property: string,
    today: Date,
): Promise<AgentFamilies | null> => {
    try {
        const allTime = [{ startDate: LIFETIME_START_DATE, endDate: TODAY }];
        const lastWeeks = [{ startDate: toDateString(weeklyWindowStart(today)), endDate: TODAY }];
        const familyDimensions = [{ name: FAMILY_DIMENSION }, { name: PURPOSE_DIMENSION }];

        const [monthly, weekly, firstFetch] = await Promise.all([
            client.runReport({
                property,
                dateRanges: allTime,
                dimensions: [{ name: "yearMonth" }, ...familyDimensions],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: agentFetchFilter,
            }),
            client.runReport({
                property,
                dateRanges: lastWeeks,
                dimensions: [{ name: "isoYearIsoWeek" }, ...familyDimensions],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: agentFetchFilter,
            }),
            client.runReport({
                property,
                dateRanges: allTime,
                dimensions: [{ name: "date" }],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: agentFetchFilter,
                orderBys: [{ dimension: { dimensionName: "date" } }],
                limit: 1,
            }),
        ]);

        return buildAgentFamilies(
            mapFamilyRows(monthly[0].rows),
            mapFamilyRows(weekly[0].rows),
            toIsoDate(dimensionValue(firstFetch[0].rows?.[0] ?? {}, 0)),
            today,
        );
    } catch (error) {
        console.error("GA4 agent family fetch failed; hiding the family chart:", error);

        return null;
    }
};

export const getAgentStats = async (
    client: AnalyticsClient,
    property: string,
    today: Date,
): Promise<AgentStats | null> => {
    try {
        const allTime = [{ startDate: LIFETIME_START_DATE, endDate: TODAY }];
        const lastWeeks = [{ startDate: toDateString(weeklyWindowStart(today)), endDate: TODAY }];
        const audience = (dimension: string) =>
            client.runReport({
                property,
                dateRanges: allTime,
                dimensions: [{ name: dimension }],
                metrics: [{ name: "totalUsers" }],
                dimensionFilter: agentEventsFilter,
                orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }],
                limit: DIMENSION_FETCH_LIMIT,
            });

        const [users, monthly, weekly, continent, device, browser, os] = await Promise.all([
            client.runReport({
                property,
                dateRanges: allTime,
                metrics: [{ name: "totalUsers" }],
                dimensionFilter: agentEventsFilter,
            }),
            client.runReport({
                property,
                dateRanges: allTime,
                dimensions: [{ name: "yearMonth" }, { name: "eventName" }],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: agentEventsFilter,
            }),
            client.runReport({
                property,
                dateRanges: lastWeeks,
                dimensions: [{ name: "isoYearIsoWeek" }, { name: "eventName" }],
                metrics: [{ name: "eventCount" }],
                dimensionFilter: agentEventsFilter,
            }),
            audience("continent"),
            audience("deviceCategory"),
            audience("browser"),
            audience("operatingSystem"),
        ]);
        const families = await getAgentFamilies(client, property, today);

        return {
            users: parseMetricValue(users[0].rows?.[0], 0),
            monthly: mapAgentBucketCounts(monthly[0].rows),
            weekly: mapAgentBucketCounts(weekly[0].rows),
            byContinent: mapAgentDimension(continent[0].rows, normalizeContinent),
            byDevice: mapAgentDimension(device[0].rows),
            byBrowser: mapAgentDimension(browser[0].rows),
            byOs: mapAgentDimension(os[0].rows),
            families,
        };
    } catch (error) {
        console.error("GA4 agent fetch failed; hiding the AI agent charts:", error);

        return null;
    }
};
