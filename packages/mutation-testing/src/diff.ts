export interface LineRange {
    start: number;
    end: number;
}

export interface ChangedFile {
    path: string;
    ranges: LineRange[];
}

const FILE_HEADER = /^\+\+\+ (.+)$/;
const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/** The path of a `+++ ` header: git quotes odd names, appends a tab after names with spaces, and says /dev/null for a deleted file. */
const headerPath = (target: string): string | undefined => {
    const name = target.replace(/\t.*$/, "");
    const unquoted = name.startsWith('"') && name.endsWith('"') ? name.slice(1, -1) : name;

    return unquoted.startsWith("b/") ? unquoted.slice(2) : undefined;
};

/** Merges overlapping and touching ranges, sorted by start. */
export const mergeRanges = (ranges: readonly LineRange[]): LineRange[] => {
    const merged: LineRange[] = [];

    for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
        const last = merged.at(-1);

        if (last !== undefined && range.start <= last.end + 1) {
            last.end = Math.max(last.end, range.end);
        } else {
            merged.push({ ...range });
        }
    }

    return merged;
};

/**
 * Reads the added and modified lines out of `git diff -U0` output, in the new file's numbering. Deleted files and
 * pure deletions (a hunk that adds no line) contribute nothing.
 */
export const parseChangedLines = (diff: string): ChangedFile[] => {
    const byPath = new Map<string, LineRange[]>();
    let current: LineRange[] | undefined;
    let inFileHeader = false;

    for (const line of diff.split("\n")) {
        if (line.startsWith("diff --git ")) {
            inFileHeader = true;
            current = undefined;
            continue;
        }

        if (inFileHeader) {
            const header = FILE_HEADER.exec(line);
            const filePath = header === null ? undefined : headerPath(header[1] as string);

            if (filePath !== undefined) {
                current = byPath.get(filePath) ?? [];
                byPath.set(filePath, current);
            }
        }

        const hunk = HUNK_HEADER.exec(line);

        if (hunk === null) {
            continue;
        }

        inFileHeader = false;

        const start = Number(hunk[1]);
        const count = hunk[2] === undefined ? 1 : Number(hunk[2]);

        if (current !== undefined && count > 0) {
            current.push({ start, end: start + count - 1 });
        }
    }

    return [...byPath.entries()]
        .map(([filePath, ranges]) => ({ path: filePath, ranges: mergeRanges(ranges) }))
        .filter((file) => file.ranges.length > 0);
};
