const DAY_MS = 86_400_000;
const RECENT_MONTHS = 12;
const WEEKLY_WINDOW_MONTHS = 3;

const pad = (value: number): string => String(value).padStart(2, "0");

const utcDay = (date: Date): Date => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export const toMonthKey = (date: Date): string => `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}`;

export const toDateString = (date: Date): string =>
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const isoWeekStart = (date: Date): Date => {
    const day = utcDay(date);
    const daysSinceMonday = (day.getUTCDay() + 6) % 7;

    return new Date(day.getTime() - daysSinceMonday * DAY_MS);
};

export const toIsoWeekKey = (date: Date): string => {
    const thursday = new Date(isoWeekStart(date).getTime() + 3 * DAY_MS);
    const isoYear = thursday.getUTCFullYear();
    const daysSinceNewYear = Math.round((thursday.getTime() - Date.UTC(isoYear, 0, 1)) / DAY_MS);

    return `${isoYear}${pad(Math.floor(daysSinceNewYear / 7) + 1)}`;
};

export const enumerateMonths = (start: string, end: string): string[] => {
    const months: string[] = [];
    let year = Number(start.slice(0, 4));
    let month = Number(start.slice(4, 6));
    const endYear = Number(end.slice(0, 4));
    const endMonth = Number(end.slice(4, 6));

    while (year < endYear || (year === endYear && month <= endMonth)) {
        months.push(`${year}${pad(month)}`);
        month += 1;

        if (month > 12) {
            month = 1;
            year += 1;
        }
    }

    return months;
};

export const recentMonths = (today: Date): string[] => {
    const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (RECENT_MONTHS - 1), 1));

    return enumerateMonths(toMonthKey(first), toMonthKey(today));
};

export const weeklyWindowStart = (today: Date): Date =>
    isoWeekStart(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (WEEKLY_WINDOW_MONTHS - 1), 1)));

export const recentWeeks = (today: Date): string[] => {
    const weeks: string[] = [];
    const last = utcDay(today).getTime();

    for (let cursor = weeklyWindowStart(today).getTime(); cursor <= last; cursor += 7 * DAY_MS) {
        weeks.push(toIsoWeekKey(new Date(cursor)));
    }

    return weeks;
};
