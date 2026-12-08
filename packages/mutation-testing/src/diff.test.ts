import { describe, expect, it } from "vitest";
import { mergeRanges, parseChangedLines } from "./diff";

const diffOf = (...lines: string[]): string => `${lines.join("\n")}\n`;

describe("diff", () => {
    describe("parseChangedLines", () => {
        it("reads a modified hunk in the new file's numbering", () => {
            const diff = diffOf(
                "diff --git a/apps/website/src/a.ts b/apps/website/src/a.ts",
                "index 111..222 100644",
                "--- a/apps/website/src/a.ts",
                "+++ b/apps/website/src/a.ts",
                "@@ -10,2 +10,3 @@ function x() {",
                "-old",
                "-old2",
                "+new",
                "+new2",
                "+new3",
            );

            expect(parseChangedLines(diff)).toEqual([
                { path: "apps/website/src/a.ts", ranges: [{ start: 10, end: 12 }] },
            ]);
        });

        it("treats a hunk without a count as a single line", () => {
            const diff = diffOf("diff --git a/a.ts b/a.ts", "--- a/a.ts", "+++ b/a.ts", "@@ -4 +4 @@", "-x", "+y");

            expect(parseChangedLines(diff)).toEqual([{ path: "a.ts", ranges: [{ start: 4, end: 4 }] }]);
        });

        it("ignores a pure deletion, which adds no line", () => {
            const diff = diffOf("diff --git a/a.ts b/a.ts", "--- a/a.ts", "+++ b/a.ts", "@@ -5,2 +4,0 @@", "-x", "-y");

            expect(parseChangedLines(diff)).toEqual([]);
        });

        it("ignores a deleted file", () => {
            const diff = diffOf(
                "diff --git a/gone.ts b/gone.ts",
                "deleted file mode 100644",
                "--- a/gone.ts",
                "+++ /dev/null",
                "@@ -1,3 +0,0 @@",
                "-a",
                "-b",
                "-c",
            );

            expect(parseChangedLines(diff)).toEqual([]);
        });

        it("reads a new file as one range from line 1", () => {
            const diff = diffOf(
                "diff --git a/new.ts b/new.ts",
                "new file mode 100644",
                "--- /dev/null",
                "+++ b/new.ts",
                "@@ -0,0 +1,3 @@",
                "+a",
                "+b",
                "+c",
            );

            expect(parseChangedLines(diff)).toEqual([{ path: "new.ts", ranges: [{ start: 1, end: 3 }] }]);
        });

        it("collects the hunks of several files", () => {
            const diff = diffOf(
                "diff --git a/a.ts b/a.ts",
                "--- a/a.ts",
                "+++ b/a.ts",
                "@@ -1 +1 @@",
                "+x",
                "@@ -9,0 +10,2 @@",
                "+y",
                "+z",
                "diff --git a/b.ts b/b.ts",
                "--- a/b.ts",
                "+++ b/b.ts",
                "@@ -3 +3 @@",
                "+w",
            );

            expect(parseChangedLines(diff)).toEqual([
                {
                    path: "a.ts",
                    ranges: [
                        { start: 1, end: 1 },
                        { start: 10, end: 11 },
                    ],
                },
                { path: "b.ts", ranges: [{ start: 3, end: 3 }] },
            ]);
        });

        it("keeps a path with spaces, which git follows with a tab", () => {
            const diff = diffOf(
                "diff --git a/a b.ts b/a b.ts",
                "--- a/a b.ts\t",
                "+++ b/a b.ts\t",
                "@@ -1 +1 @@",
                "+x",
            );

            expect(parseChangedLines(diff)).toEqual([{ path: "a b.ts", ranges: [{ start: 1, end: 1 }] }]);
        });

        it("unquotes a path that git quoted", () => {
            const diff = diffOf(
                'diff --git "a/\\303\\251.ts" "b/\\303\\251.ts"',
                '--- "a/e.ts"',
                '+++ "b/e.ts"',
                "@@ -1 +1 @@",
                "+x",
            );

            expect(parseChangedLines(diff)).toEqual([{ path: "e.ts", ranges: [{ start: 1, end: 1 }] }]);
        });

        it("does not mistake an added line that starts with ++ for a file header", () => {
            const diff = diffOf(
                "diff --git a/a.ts b/a.ts",
                "--- a/a.ts",
                "+++ b/a.ts",
                "@@ -1 +1,2 @@",
                "+++ b/fake.ts",
                "+x",
            );

            expect(parseChangedLines(diff)).toEqual([{ path: "a.ts", ranges: [{ start: 1, end: 2 }] }]);
        });

        it("returns nothing for an empty diff", () => {
            expect(parseChangedLines("")).toEqual([]);
        });
    });

    describe("mergeRanges", () => {
        it("sorts and merges overlapping and touching ranges but not gaps", () => {
            expect(
                mergeRanges([
                    { start: 20, end: 25 },
                    { start: 1, end: 5 },
                    { start: 6, end: 8 },
                    { start: 4, end: 7 },
                    { start: 10, end: 12 },
                ]),
            ).toEqual([
                { start: 1, end: 8 },
                { start: 10, end: 12 },
                { start: 20, end: 25 },
            ]);
        });

        it("keeps the larger end when a range is swallowed by the previous one", () => {
            expect(
                mergeRanges([
                    { start: 1, end: 10 },
                    { start: 2, end: 3 },
                ]),
            ).toEqual([{ start: 1, end: 10 }]);
        });

        it("does not mutate its input", () => {
            const input = [{ start: 1, end: 2 }];

            mergeRanges(input);

            expect(input).toEqual([{ start: 1, end: 2 }]);
        });
    });
});
