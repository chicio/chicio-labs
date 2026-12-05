import { enumerateMonths, toDateString, toMonthKey } from "@/lib/blog-stats/periods";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isArchiveMonth = (value: string): boolean => MONTH_PATTERN.test(value);

export const fromGaYearMonth = (yearMonth: string): string => `${yearMonth.slice(0, 4)}-${yearMonth.slice(4, 6)}`;

const toYearMonthKey = (month: string): string => month.replace("-", "");

const SETTLE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export const lastFinishedMonth = (now: Date): string => {
    const settled = new Date(now.getTime() - SETTLE_DAYS * DAY_MS);

    return fromGaYearMonth(toMonthKey(new Date(Date.UTC(settled.getUTCFullYear(), settled.getUTCMonth() - 1, 1))));
};

export const monthDateRange = (month: string): { startDate: string; endDate: string } => {
    const year = Number(month.slice(0, 4));
    const monthIndex = Number(month.slice(5, 7)) - 1;

    return {
        startDate: toDateString(new Date(Date.UTC(year, monthIndex, 1))),
        endDate: toDateString(new Date(Date.UTC(year, monthIndex + 1, 0))),
    };
};

export const missingMonths = (first: string, last: string, archived: readonly string[]): string[] => {
    const saved = new Set(archived);

    return enumerateMonths(toYearMonthKey(first), toYearMonthKey(last))
        .map(fromGaYearMonth)
        .filter((month) => !saved.has(month));
};
