import { mergeRanges, type ChangedFile, type LineRange } from "./diff";
import { MUTATION_WORKSPACES, toMutableSource, type MutationWorkspace } from "./workspaces";

export interface WorkspaceTarget {
    workspace: MutationWorkspace;
    /** The repository-relative paths of the files to mutate, in path order. */
    files: string[];
    /** Stryker `--mutate` expressions, relative to the workspace: `src/lib/x.ts:10-30`, or the bare path for a whole file. */
    mutate: string[];
}

const PATH_WITH_RANGE = /^(.+?):(\d+)(?:-(\d+))?$/;

/** Parses `path`, `path:12` or `path:12-30` (repository-relative) into a file and the lines to mutate. */
export const parseTargetArgument = (argument: string): ChangedFile => {
    const match = PATH_WITH_RANGE.exec(argument);

    if (match === null) {
        return { path: argument, ranges: [] };
    }

    const start = Number(match[2]);
    const end = match[3] === undefined ? start : Number(match[3]);

    if (start < 1 || end < start) {
        throw new Error(`Invalid line range in "${argument}": expected <start>-<end> with 1 <= start <= end`);
    }

    return { path: match[1] as string, ranges: [{ start, end }] };
};

const GLOB_METACHARACTERS = /[[\]*?{}()!]/g;

/**
 * Stryker reads every `--mutate` entry as a minimatch glob, so a Next.js dynamic segment such as `[tag]` or
 * `[[...path]]` would match nothing. Backslash escapes do not survive Stryker's path normalization; a one-character
 * class does (`[` becomes `[[]`, `]` becomes `[]]`).
 */
export const escapeGlob = (path: string): string => path.replace(GLOB_METACHARACTERS, "[$&]");

const rangeExpression = (path: string, range: LineRange): string => `${escapeGlob(path)}:${range.start}-${range.end}`;

/**
 * Groups files by workspace, keeping only the mutable sources. A file with no ranges is mutated whole. Workspaces
 * come out in the fixed `MUTATION_WORKSPACES` order and files in path order, so a run is reproducible.
 */
export const planTargets = (files: readonly ChangedFile[]): WorkspaceTarget[] => {
    const byWorkspace = new Map<MutationWorkspace, Map<string, LineRange[] | "whole">>();

    for (const file of files) {
        const source = toMutableSource(file.path);

        if (source === undefined) {
            continue;
        }

        const sources = byWorkspace.get(source.workspace) ?? new Map<string, LineRange[] | "whole">();
        const known = sources.get(source.path);

        if (known === "whole" || file.ranges.length === 0) {
            sources.set(source.path, "whole");
        } else {
            sources.set(source.path, [...(known ?? []), ...file.ranges]);
        }

        byWorkspace.set(source.workspace, sources);
    }

    return MUTATION_WORKSPACES.filter((workspace) => byWorkspace.has(workspace)).map((workspace) => {
        const sources = byWorkspace.get(workspace) as Map<string, LineRange[] | "whole">;
        const sorted = [...sources.entries()].sort(([a], [b]) => a.localeCompare(b));
        const mutate = sorted.flatMap(([path, ranges]) =>
            ranges === "whole" ? [escapeGlob(path)] : mergeRanges(ranges).map((range) => rangeExpression(path, range)),
        );

        return { workspace, files: sorted.map(([path]) => `${workspace.directory}/${path}`), mutate };
    });
};
