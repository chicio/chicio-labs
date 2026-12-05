export const audienceDimensions = ["continent", "deviceCategory", "browser", "operatingSystem"] as const;

export type AudienceDimension = (typeof audienceDimensions)[number];

export type ArchiveRow = [dimensions: string[], metrics: number[]];

export interface ArchiveReport {
    dimensions: string[];
    metrics: string[];
    rows: ArchiveRow[];
}

export interface ArchiveTotals {
    screenPageViews: number;
    totalUsers: number;
    sessions: number;
    eventCount: number;
}

export interface ArchiveAudienceSplit {
    people: ArchiveReport;
    agents: ArchiveReport;
}

export interface MonthArchive {
    month: string;
    totals: ArchiveTotals;
    daily: ArchiveReport;
    pages: ArchiveReport;
    pageAgentFetches: ArchiveReport;
    breakdowns: Record<AudienceDimension, ArchiveAudienceSplit>;
    agentFetches: ArchiveReport;
}
