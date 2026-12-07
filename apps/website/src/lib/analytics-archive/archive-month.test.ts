import { describe, it, expect, vi } from "vitest";
import { EmptyMonthError, fetchFirstMonth, fetchMonthArchive, type RunReport } from "./archive-month";
import type { ArchiveRequest } from "./archive-reports";

const row = (dimensions: string[], metrics: number[]) => ({
    dimensionValues: dimensions.map((value) => ({ value })),
    metricValues: metrics.map((value) => ({ value: String(value) })),
});

const names = (request: ArchiveRequest): string => (request.dimensions ?? []).map((entry) => entry.name).join(",");

const withData: RunReport = async (request) => {
    switch (names(request)) {
        case "":
            return { rows: [row([], [120, 40, 55, 900])] };
        case "date,eventName,contentType,hostName":
            return {
                rows: [
                    row(["20260102", "page_view", "markdown", "www.fabrizioduroni.it"], [3, 0, 3]),
                    row(["20260101", "page_view", "(not set)", "localhost"], [7, 4, 20]),
                ],
            };
        case "pagePath,contentType,hostName":
            return {
                rows: [
                    row(["/b", "(not set)", "localhost"], [1]),
                    row(["/a", "markdown", "www.fabrizioduroni.it"], [5]),
                ],
            };
        case "pagePath":
            return { rows: [row(["/b"], [2]), row(["/a"], [3])] };
        case "customEvent:agent_family,customEvent:agent_purpose":
            return { rows: [] };
        default:
            return { rows: [row(["Europe", "www.fabrizioduroni.it"], [10])] };
    }
};

describe("archive-month", () => {
    describe("fetchMonthArchive", () => {
        it("keeps GA4's raw dimension and metric values and sorts rows by their dimensions", async () => {
            const archive = await fetchMonthArchive(withData, "2026-01");

            expect(archive.month).toBe("2026-01");
            expect(archive.totals).toEqual({ screenPageViews: 120, totalUsers: 40, sessions: 55, eventCount: 900 });
            expect(archive.daily.rows).toEqual([
                [
                    ["20260101", "page_view", "(not set)", "localhost"],
                    [7, 4, 20],
                ],
                [
                    ["20260102", "page_view", "markdown", "www.fabrizioduroni.it"],
                    [3, 0, 3],
                ],
            ]);
            expect(archive.daily.dimensions).toEqual(["date", "eventName", "contentType", "hostName"]);
            expect(archive.daily.metrics).toEqual(["screenPageViews", "sessions", "eventCount"]);
            expect(archive.pages.dimensions).toEqual(["pagePath", "contentType", "hostName"]);
            expect(archive.pages.rows).toEqual([
                [["/a", "markdown", "www.fabrizioduroni.it"], [5]],
                [["/b", "(not set)", "localhost"], [1]],
            ]);
            expect(archive.agentFetches.rows).toEqual([]);
        });

        it("strips query strings from page paths and merges the counts, for page views and Agent Fetches", async () => {
            const runReport: RunReport = async (request) => {
                switch (names(request)) {
                    case "pagePath,contentType,hostName":
                        return {
                            rows: [
                                row(["/a%3Ffbclid=1", "(not set)", "localhost"], [2]),
                                row(["/a#comment-9", "(not set)", "localhost"], [3]),
                                row(["/a", "markdown", "www.fabrizioduroni.it"], [4]),
                            ],
                        };
                    case "pagePath":
                        return { rows: [row(["/b?x=1"], [1]), row(["/b"], [2])] };
                    default:
                        return { rows: [] };
                }
            };

            const archive = await fetchMonthArchive(runReport, "2026-01");

            expect(archive.pages.rows).toEqual([
                [["/a", "(not set)", "localhost"], [5]],
                [["/a", "markdown", "www.fabrizioduroni.it"], [4]],
            ]);
            expect(archive.pageAgentFetches.rows).toEqual([[["/b"], [3]]]);
        });

        it("splits every breakdown into people and agents", async () => {
            const archive = await fetchMonthArchive(withData, "2026-01");

            expect(Object.keys(archive.breakdowns)).toEqual([
                "continent",
                "deviceCategory",
                "browser",
                "operatingSystem",
            ]);
            expect(archive.breakdowns.browser.people.rows).toEqual([[["Europe", "www.fabrizioduroni.it"], [10]]]);
            expect(archive.breakdowns.browser.agents.dimensions).toEqual(["browser", "hostName"]);
        });

        it("runs the reports one after the other, each for the month asked", async () => {
            let inFlight = 0;
            let maxInFlight = 0;
            const requests: ArchiveRequest[] = [];
            const runReport: RunReport = async (request) => {
                requests.push(request);
                inFlight += 1;
                maxInFlight = Math.max(maxInFlight, inFlight);
                await Promise.resolve();
                inFlight -= 1;

                return { rows: [row(["x"], [1])] };
            };

            await fetchMonthArchive(runReport, "2026-02");

            expect(requests).toHaveLength(13);
            expect(maxInFlight).toBe(1);
            expect(requests.every((request) => request.dateRanges?.[0]?.endDate === "2026-02-28")).toBe(true);
        });

        it("saves a month with little data as it is", async () => {
            const runReport: RunReport = async (request) =>
                names(request) === "date,eventName,contentType,hostName"
                    ? { rows: [row(["20250601", "session_start", "(not set)", "localhost"], [0, 1, 2])] }
                    : { rows: [] };

            const archive = await fetchMonthArchive(runReport, "2025-06");

            expect(archive.totals).toEqual({ screenPageViews: 0, totalUsers: 0, sessions: 0, eventCount: 0 });
            expect(archive.daily.rows).toHaveLength(1);
        });

        it("refuses a month for which GA4 returns no row for any report", async () => {
            await expect(fetchMonthArchive(async () => ({ rows: [] }), "2026-01")).rejects.toBeInstanceOf(
                EmptyMonthError,
            );
            await expect(fetchMonthArchive(async () => ({}), "2026-01")).rejects.toThrow(/no rows at all for 2026-01/);
        });

        it("refuses a partial month when GA4 holds more rows than it returned", async () => {
            const runReport: RunReport = async () => ({ rows: [row(["x"], [1])], rowCount: 2 });

            await expect(fetchMonthArchive(runReport, "2026-01")).rejects.toThrow(/1 of 2 rows for 2026-01/);
        });

        it("propagates a GA4 error instead of saving anything", async () => {
            const runReport = vi.fn<RunReport>().mockRejectedValue(new Error("quota exhausted"));

            await expect(fetchMonthArchive(runReport, "2026-01")).rejects.toThrow("quota exhausted");
        });
    });

    describe("fetchFirstMonth", () => {
        it("asks GA4 for the earliest month with events and returns it as an archive month", async () => {
            const runReport = vi.fn<RunReport>().mockResolvedValue({ rows: [row(["202209"], [14])] });

            await expect(fetchFirstMonth(runReport)).resolves.toBe("2022-09");
            expect(runReport).toHaveBeenCalledWith({
                dateRanges: [{ startDate: "2015-08-14", endDate: "today" }],
                dimensions: [{ name: "yearMonth" }],
                metrics: [{ name: "eventCount" }],
                orderBys: [{ dimension: { dimensionName: "yearMonth" }, desc: false }],
                limit: 1,
            });
        });

        it("returns null when GA4 has no data", async () => {
            await expect(fetchFirstMonth(async () => ({}))).resolves.toBeNull();
        });
    });
});
