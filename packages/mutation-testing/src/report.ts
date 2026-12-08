/** The Stryker statuses that make a mutant a Surviving Mutant, as the report spells them. */
export type SurvivingStatus = "Survived" | "NoCoverage" | "Timeout";

const SURVIVING_STATUSES: readonly string[] = ["Survived", "NoCoverage", "Timeout"];

const STATUS_SUFFIX: Record<SurvivingStatus, string> = {
    Survived: "",
    NoCoverage: " (no coverage)",
    Timeout: " (timeout)",
};

export interface SurvivingMutant {
    /** The path relative to the repository root. */
    file: string;
    line: number;
    column: number;
    mutator: string;
    replacement: string;
    status: SurvivingStatus;
}

export type MutationOutcome =
    | { status: "ran"; survivors: SurvivingMutant[] }
    | { status: "skipped"; reason: string }
    | { status: "error"; reason: string };

interface ReportMutant {
    mutatorName: string;
    replacement?: string;
    status: string;
    location: { start: { line: number; column: number } };
}

interface MutationReport {
    files: Record<string, { mutants: ReportMutant[] }>;
}

const REPLACEMENT_LIMIT = 60;

const isSurvivingStatus = (status: string): status is SurvivingStatus => SURVIVING_STATUSES.includes(status);

const isReport = (value: unknown): value is MutationReport => {
    const files = (value as { files?: unknown } | null)?.files;

    return typeof files === "object" && files !== null;
};

/** The mutated code on one line, trimmed and cut to a length that stays readable in a list. */
export const summarizeReplacement = (replacement: string | undefined): string =>
    (replacement ?? "").replace(/\s+/g, " ").trim().slice(0, REPLACEMENT_LIMIT);

/**
 * Reads Stryker's `mutation.json` of one workspace and returns every mutant that Survived, had NoCoverage or
 * Timed out, with the path made relative to the repository. Stryker counts a Timeout as detected, but a mutant that
 * reruns the whole suite can hit its timeout without any test noticing it, so a timeout is never read as a clean
 * report. Throws when the text is not a mutation report.
 */
export const readSurvivors = (workspaceDirectory: string, reportJson: string): SurvivingMutant[] => {
    const report: unknown = JSON.parse(reportJson);

    if (!isReport(report)) {
        throw new Error("The mutation report has no files");
    }

    return Object.entries(report.files).flatMap(([file, { mutants }]) =>
        mutants
            .filter((mutant): mutant is ReportMutant & { status: SurvivingStatus } => isSurvivingStatus(mutant.status))
            .map((mutant) => ({
                file: `${workspaceDirectory}/${file}`,
                line: mutant.location.start.line,
                column: mutant.location.start.column,
                mutator: mutant.mutatorName,
                replacement: summarizeReplacement(mutant.replacement),
                status: mutant.status,
            })),
    );
};

/** Orders survivors by file, line and column, so the ids M1, M2, … are stable from run to run. */
export const sortSurvivors = (survivors: readonly SurvivingMutant[]): SurvivingMutant[] =>
    [...survivors].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

/** The block agents read: it is always the end of stdout. */
export const formatOutcome = (outcome: MutationOutcome): string => {
    if (outcome.status !== "ran") {
        return `Mutation testing: ${outcome.status} (${oneLine(outcome.reason)})`;
    }

    const lines = sortSurvivors(outcome.survivors).map(
        (mutant, index) =>
            `M${index + 1} ${mutant.file}:${mutant.line}:${mutant.column} ${mutant.mutator} → ${mutant.replacement}` +
            STATUS_SUFFIX[mutant.status],
    );

    return ["Mutation testing: ran", `Surviving Mutants: ${outcome.survivors.length}`, ...lines].join("\n");
};
