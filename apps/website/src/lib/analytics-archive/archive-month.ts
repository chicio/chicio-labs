import type { protos } from "@google-analytics/data";
import {
    audienceDimensions,
    type ArchiveReport,
    type ArchiveTotals,
    type MonthArchive,
} from "@/types/content/analytics-archive";
import { LIFETIME_START_DATE, TODAY } from "@/lib/blog-stats/analytics-client";
import { dimensionValue, parseMetricValue } from "@/lib/blog-stats/report-rows";
import { fromGaYearMonth } from "./archive-months";
import { type ArchiveRequest, monthReportSpecs, type ReportSpec, toArchiveRequest } from "./archive-reports";

export type RunReport = (request: ArchiveRequest) => Promise<protos.google.analytics.data.v1beta.IRunReportResponse>;

export class EmptyMonthError extends Error {
    constructor(month: string) {
        super(`GA4 returned no rows at all for ${month}. Refusing to archive an outage as zeros.`);
        this.name = "EmptyMonthError";
    }
}

const compareRows = (a: ArchiveReport["rows"][number], b: ArchiveReport["rows"][number]): number => {
    const left = a[0].join("\u0000");
    const right = b[0].join("\u0000");

    if (left < right) {
        return -1;
    }

    return left > right ? 1 : 0;
};

const fetchReport = async (runReport: RunReport, spec: ReportSpec, month: string): Promise<ArchiveReport> => {
    const response = await runReport(toArchiveRequest(spec, month));
    const rows = response.rows ?? [];
    const rowCount = Number(response.rowCount ?? rows.length);

    if (rowCount > rows.length) {
        throw new Error(`GA4 returned ${rows.length} of ${rowCount} rows for ${month}: refusing a partial month.`);
    }

    return {
        dimensions: spec.dimensions,
        metrics: spec.metrics,
        rows: rows
            .map((row): ArchiveReport["rows"][number] => [
                spec.dimensions.map((_, index) => dimensionValue(row, index)),
                spec.metrics.map((_, index) => parseMetricValue(row, index)),
            ])
            .sort(compareRows),
    };
};

const toTotals = (report: ArchiveReport): ArchiveTotals => {
    const metrics = report.rows[0]?.[1] ?? [];

    return {
        screenPageViews: metrics[0] ?? 0,
        totalUsers: metrics[1] ?? 0,
        sessions: metrics[2] ?? 0,
        eventCount: metrics[3] ?? 0,
    };
};

export const fetchMonthArchive = async (runReport: RunReport, month: string): Promise<MonthArchive> => {
    const specs = monthReportSpecs();
    const totals = await fetchReport(runReport, specs.totals, month);
    const daily = await fetchReport(runReport, specs.daily, month);
    const pages = await fetchReport(runReport, specs.pages, month);
    const pageAgentFetches = await fetchReport(runReport, specs.pageAgentFetches, month);
    const breakdowns = {} as MonthArchive["breakdowns"];

    for (const dimension of audienceDimensions) {
        breakdowns[dimension] = {
            people: await fetchReport(runReport, specs.breakdowns[dimension].people, month),
            agents: await fetchReport(runReport, specs.breakdowns[dimension].agents, month),
        };
    }

    const agentFetches = await fetchReport(runReport, specs.agentFetches, month);
    const reports = [
        totals,
        daily,
        pages,
        pageAgentFetches,
        agentFetches,
        ...audienceDimensions.flatMap((dimension) => [breakdowns[dimension].people, breakdowns[dimension].agents]),
    ];

    if (reports.every((report) => report.rows.length === 0)) {
        throw new EmptyMonthError(month);
    }

    return { month, totals: toTotals(totals), daily, pages, pageAgentFetches, breakdowns, agentFetches };
};

export const fetchFirstMonth = async (runReport: RunReport): Promise<string | null> => {
    const response = await runReport({
        dateRanges: [{ startDate: LIFETIME_START_DATE, endDate: TODAY }],
        dimensions: [{ name: "yearMonth" }],
        metrics: [{ name: "eventCount" }],
        orderBys: [{ dimension: { dimensionName: "yearMonth" }, desc: false }],
        limit: 1,
    });
    const first = response.rows?.[0];

    return first ? fromGaYearMonth(dimensionValue(first, 0)) : null;
};
