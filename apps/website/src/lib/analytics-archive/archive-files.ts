import fs from "node:fs";
import path from "node:path";
import { audienceDimensions, type ArchiveReport, type MonthArchive } from "@/types/content/analytics-archive";
import { isArchiveMonth } from "./archive-months";

const FILE_PATTERN = /^(\d{4}-\d{2})\.json$/;
const TOTALS_KEYS = ["screenPageViews", "totalUsers", "sessions", "eventCount"] as const;

export const archiveFilePath = (dir: string, month: string): string => path.join(dir, `${month}.json`);

export const listArchivedMonths = (dir: string): string[] =>
    fs
        .readdirSync(dir)
        .map((name) => FILE_PATTERN.exec(name)?.[1])
        .filter((month): month is string => month !== undefined && isArchiveMonth(month))
        .sort();

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((entry) => typeof entry === "string");

const isNumberArray = (value: unknown): value is number[] =>
    Array.isArray(value) && value.every((entry) => typeof entry === "number" && Number.isFinite(entry));

const isArchiveReport = (value: unknown): value is ArchiveReport =>
    isRecord(value) &&
    isStringArray(value.dimensions) &&
    isStringArray(value.metrics) &&
    Array.isArray(value.rows) &&
    value.rows.every(
        (row) =>
            Array.isArray(row) &&
            row.length === 2 &&
            isStringArray(row[0]) &&
            isNumberArray(row[1]) &&
            row[0].length === (value.dimensions as string[]).length &&
            row[1].length === (value.metrics as string[]).length,
    );

const isMonthArchive = (value: unknown): value is MonthArchive =>
    isRecord(value) &&
    typeof value.month === "string" &&
    isArchiveMonth(value.month) &&
    isRecord(value.totals) &&
    TOTALS_KEYS.every((key) => typeof (value.totals as Record<string, unknown>)[key] === "number") &&
    isArchiveReport(value.daily) &&
    isArchiveReport(value.pages) &&
    isArchiveReport(value.pageAgentFetches) &&
    isArchiveReport(value.agentFetches) &&
    isRecord(value.breakdowns) &&
    audienceDimensions.every((dimension) => {
        const split = (value.breakdowns as Record<string, unknown>)[dimension];

        return isRecord(split) && isArchiveReport(split.people) && isArchiveReport(split.agents);
    });

export const parseMonthArchive = (json: string): MonthArchive => {
    const value: unknown = JSON.parse(json);

    if (!isMonthArchive(value)) {
        throw new Error("Not a valid Analytics Archive month.");
    }

    return value;
};

const renderReport = (report: ArchiveReport, pad: string): string => {
    const rows = report.rows.map((row) => `${pad}    ${JSON.stringify(row)}`).join(",\n");
    const rowsBlock = report.rows.length === 0 ? "[]" : `[\n${rows}\n${pad}  ]`;

    return [
        "{",
        `${pad}  "dimensions": ${JSON.stringify(report.dimensions)},`,
        `${pad}  "metrics": ${JSON.stringify(report.metrics)},`,
        `${pad}  "rows": ${rowsBlock}`,
        `${pad}}`,
    ].join("\n");
};

const renderValue = (value: unknown, pad: string): string => {
    if (isArchiveReport(value)) {
        return renderReport(value, pad);
    }

    if (isRecord(value)) {
        const entries = Object.entries(value).map(
            ([key, entry]) => `${pad}  ${JSON.stringify(key)}: ${renderValue(entry, `${pad}  `)}`,
        );

        return `{\n${entries.join(",\n")}\n${pad}}`;
    }

    return JSON.stringify(value);
};

export const serializeMonthArchive = (archive: MonthArchive): string => `${renderValue(archive, "")}\n`;

export const writeMonthArchive = (dir: string, archive: MonthArchive): string => {
    const target = archiveFilePath(dir, archive.month);

    if (fs.existsSync(target)) {
        throw new Error(`${archive.month} is already archived: ${target}. An archived month is never rewritten.`);
    }

    const text = serializeMonthArchive(archive);

    parseMonthArchive(text);

    const partial = `${target}.partial`;

    fs.writeFileSync(partial, text);
    fs.renameSync(partial, target);

    return target;
};
