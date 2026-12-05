import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { listArchivedMonths } from "./archive-files";
import type { RunReport } from "./archive-month";
import type { ArchiveRequest } from "./archive-reports";
import { runAnalyticsArchive } from "./archive-runner";

const row = (dimensions: string[], metrics: number[]) => ({
    dimensionValues: dimensions.map((value) => ({ value })),
    metricValues: metrics.map((value) => ({ value: String(value) })),
});

const isFirstMonthRequest = (request: ArchiveRequest): boolean => request.dimensions?.[0]?.name === "yearMonth";

const ga4 = (firstYearMonth: string | null) => {
    const months: string[] = [];
    const runReport: RunReport = async (request) => {
        if (isFirstMonthRequest(request)) {
            return { rows: firstYearMonth ? [row([firstYearMonth], [1])] : [] };
        }

        const start = request.dateRanges?.[0]?.startDate ?? "";

        if (request.metrics?.length === 4) {
            months.push(start.slice(0, 7));
        }

        return { rows: [row(request.dimensions?.map(() => "x") ?? [], request.metrics?.map(() => 1) ?? [])] };
    };

    return { runReport, months };
};

describe("archive-runner", () => {
    let dir: string;
    const log = vi.fn<(message: string) => void>();
    const now = new Date("2026-12-04T06:00:00Z");

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "analytics-archive-runner-"));
        log.mockClear();
    });

    afterEach(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    describe("runAnalyticsArchive", () => {
        it("backfills every finished month from the first GA4 month, never the current one", async () => {
            const { runReport } = ga4("202609");

            const written = await runAnalyticsArchive({ runReport, dir, now, log });

            expect(written).toEqual(["2026-09", "2026-10", "2026-11"]);
            expect(listArchivedMonths(dir)).toEqual(["2026-09", "2026-10", "2026-11"]);
        });

        it("fills only what is missing, healing a missed run, and leaves archived months untouched", async () => {
            const { runReport, months } = ga4("202609");
            await runAnalyticsArchive({ runReport, dir, now: new Date("2026-10-04T06:00:00Z"), log });
            const before = fs.readFileSync(path.join(dir, "2026-09.json"), "utf8");
            months.length = 0;

            const written = await runAnalyticsArchive({ runReport, dir, now, log });

            expect(written).toEqual(["2026-10", "2026-11"]);
            expect(months).toEqual(["2026-10", "2026-11"]);
            expect(fs.readFileSync(path.join(dir, "2026-09.json"), "utf8")).toBe(before);
        });

        it("does nothing, and says so, when the archive is complete", async () => {
            const { runReport, months } = ga4("202611");
            await runAnalyticsArchive({ runReport, dir, now, log });
            months.length = 0;

            await expect(runAnalyticsArchive({ runReport, dir, now, log })).resolves.toEqual([]);

            expect(months).toEqual([]);
            expect(log).toHaveBeenLastCalledWith("Analytics Archive is complete: 2026-11 to 2026-11.");
        });

        it("fails when GA4 has no data at all", async () => {
            await expect(runAnalyticsArchive({ runReport: ga4(null).runReport, dir, now, log })).rejects.toThrow(
                /no data at all/,
            );
        });

        it("writes nothing for a month whose reports fail, and keeps the months already saved", async () => {
            const { runReport } = ga4("202609");
            const failingOnOctober: RunReport = async (request) => {
                if (request.dateRanges?.[0]?.startDate === "2026-10-01") {
                    throw new Error("quota exhausted");
                }

                return runReport(request);
            };

            await expect(runAnalyticsArchive({ runReport: failingOnOctober, dir, now, log })).rejects.toThrow(
                "quota exhausted",
            );

            expect(fs.readdirSync(dir)).toEqual(["2026-09.json"]);
        });
    });
});
