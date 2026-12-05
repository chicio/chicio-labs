import type { ArchiveReport, ArchiveRow } from "@/types/content/analytics-archive";
import { compareRows } from "./archive-rows";

const PAGE_PATH_DIMENSION = "pagePath";
const QUERY_OR_FRAGMENT = /[?#]|%3F|%23/i;

export const cleanPagePath = (path: string): string => {
    const start = path.search(QUERY_OR_FRAGMENT);

    if (start === -1) {
        return path;
    }

    return path.slice(0, start) || "/";
};

export const cleanPagePaths = (report: ArchiveReport): ArchiveReport => {
    const index = report.dimensions.indexOf(PAGE_PATH_DIMENSION);

    if (index === -1) {
        return report;
    }

    const merged = new Map<string, ArchiveRow>();

    for (const [dimensions, metrics] of report.rows) {
        const cleaned = dimensions.map((value, position) => (position === index ? cleanPagePath(value) : value));
        const key = JSON.stringify(cleaned);
        const existing = merged.get(key);

        merged.set(
            key,
            existing
                ? [cleaned, existing[1].map((total, position) => total + (metrics[position] ?? 0))]
                : [cleaned, metrics],
        );
    }

    return { ...report, rows: [...merged.values()].sort(compareRows) };
};
