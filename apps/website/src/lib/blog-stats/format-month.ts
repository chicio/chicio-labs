import type { BucketGranularity } from "@/types/content/analytics-stats";

const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

export const formatAnalyticsMonth = (yearMonth: string): string => {
    if (!/^\d{6}$/.test(yearMonth)) {
        return yearMonth;
    }

    const year = Number(yearMonth.slice(0, 4));
    const monthIndex = Number(yearMonth.slice(4, 6)) - 1;

    if (monthIndex < 0 || monthIndex > 11) {
        return yearMonth;
    }

    return `${MONTH_NAMES[monthIndex]} ${year}`;
};

export const formatShortAnalyticsMonth = (yearMonth: string): string => {
    if (!/^\d{6}$/.test(yearMonth)) {
        return yearMonth;
    }

    const monthIndex = Number(yearMonth.slice(4, 6)) - 1;

    if (monthIndex < 0 || monthIndex > 11) {
        return yearMonth;
    }

    return `${MONTH_NAMES[monthIndex].slice(0, 3)} '${yearMonth.slice(2, 4)}`;
};

export const formatAnalyticsWeek = (yearWeek: string): string =>
    /^\d{6}$/.test(yearWeek) ? `W${yearWeek.slice(4, 6)} '${yearWeek.slice(2, 4)}` : yearWeek;

export const formatAnalyticsBucket = (bucket: string, granularity: BucketGranularity): string =>
    granularity === "week" ? formatAnalyticsWeek(bucket) : formatShortAnalyticsMonth(bucket);

export const formatAnalyticsDate = (isoDate: string): string => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
        return isoDate;
    }

    const monthIndex = Number(isoDate.slice(5, 7)) - 1;

    if (monthIndex < 0 || monthIndex > 11) {
        return isoDate;
    }

    return `${Number(isoDate.slice(8, 10))} ${MONTH_NAMES[monthIndex]} ${isoDate.slice(0, 4)}`;
};
