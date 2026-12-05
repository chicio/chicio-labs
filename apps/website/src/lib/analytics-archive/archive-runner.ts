import { listArchivedMonths, writeMonthArchive } from "./archive-files";
import { fetchFirstMonth, fetchMonthArchive, type RunReport } from "./archive-month";
import { lastFinishedMonth, missingMonths } from "./archive-months";

export interface ArchiveRunOptions {
    runReport: RunReport;
    dir: string;
    now: Date;
    log: (message: string) => void;
}

export const runAnalyticsArchive = async ({ runReport, dir, now, log }: ArchiveRunOptions): Promise<string[]> => {
    const first = await fetchFirstMonth(runReport);

    if (first === null) {
        throw new Error("GA4 returned no data at all: refusing to archive an outage.");
    }

    const last = lastFinishedMonth(now);
    const months = missingMonths(first, last, listArchivedMonths(dir));

    if (months.length === 0) {
        log(`Analytics Archive is complete: ${first} to ${last}.`);

        return [];
    }

    log(`Archiving ${months.length} month(s): ${months[0]} to ${months[months.length - 1]}.`);

    for (const month of months) {
        writeMonthArchive(dir, await fetchMonthArchive(runReport, month));
        log(`Archived ${month}.`);
    }

    return months;
};
