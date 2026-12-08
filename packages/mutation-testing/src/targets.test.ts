import { describe, expect, it } from "vitest";
import { escapeGlob, parseTargetArgument, planTargets } from "./targets";
import { MUTATION_WORKSPACES, toMutableSource } from "./workspaces";

describe("targets", () => {
    describe("parseTargetArgument", () => {
        it("reads a bare path as a whole file", () => {
            expect(parseTargetArgument("apps/website/src/lib/a.ts")).toEqual({
                path: "apps/website/src/lib/a.ts",
                ranges: [],
            });
        });

        it("reads path:start-end", () => {
            expect(parseTargetArgument("apps/website/src/lib/a.ts:10-30")).toEqual({
                path: "apps/website/src/lib/a.ts",
                ranges: [{ start: 10, end: 30 }],
            });
        });

        it("reads path:line as a one-line range", () => {
            expect(parseTargetArgument("packages/labs-catalog/src/validate.ts:7").ranges).toEqual([
                { start: 7, end: 7 },
            ]);
        });

        it("rejects a range that ends before it starts", () => {
            expect(() => parseTargetArgument("a.ts:30-10")).toThrow(/Invalid line range in "a.ts:30-10"/);
        });

        it("rejects line zero", () => {
            expect(() => parseTargetArgument("a.ts:0-3")).toThrow(/Invalid line range/);
        });
    });

    describe("planTargets", () => {
        it("groups the files by workspace, with workspace-relative --mutate expressions", () => {
            const plan = planTargets([
                { path: "packages/labs-catalog/src/validate.ts", ranges: [{ start: 1, end: 4 }] },
                { path: "apps/website/src/lib/b.ts", ranges: [{ start: 5, end: 6 }] },
                { path: "apps/website/src/lib/a.ts", ranges: [{ start: 9, end: 9 }] },
            ]);

            expect(plan).toEqual([
                {
                    workspace: MUTATION_WORKSPACES[0],
                    files: ["apps/website/src/lib/a.ts", "apps/website/src/lib/b.ts"],
                    mutate: ["src/lib/a.ts:9-9", "src/lib/b.ts:5-6"],
                },
                {
                    workspace: MUTATION_WORKSPACES[3],
                    files: ["packages/labs-catalog/src/validate.ts"],
                    mutate: ["src/validate.ts:1-4"],
                },
            ]);
        });

        it("keeps the fixed workspace order whatever the order of the files", () => {
            const plan = planTargets([
                { path: "packages/matrix-design-system/src/atoms/x/x.tsx", ranges: [{ start: 1, end: 2 }] },
                { path: "apps/labs-hub/src/lib/y.ts", ranges: [{ start: 1, end: 2 }] },
            ]);

            expect(plan.map((target) => target.workspace.name)).toEqual(["labs-hub", "matrix-design-system"]);
        });

        it("merges the ranges of one file", () => {
            const plan = planTargets([
                {
                    path: "apps/website/src/lib/a.ts",
                    ranges: [
                        { start: 1, end: 3 },
                        { start: 4, end: 5 },
                        { start: 9, end: 9 },
                    ],
                },
                { path: "apps/website/src/lib/a.ts", ranges: [{ start: 3, end: 6 }] },
            ]);

            expect(plan[0]?.mutate).toEqual(["src/lib/a.ts:1-6", "src/lib/a.ts:9-9"]);
        });

        it("mutates a file with no ranges whole, and whole wins over a range of the same file", () => {
            const plan = planTargets([
                { path: "apps/website/src/lib/a.ts", ranges: [] },
                { path: "apps/website/src/lib/a.ts", ranges: [{ start: 3, end: 4 }] },
                { path: "apps/website/src/lib/c.ts", ranges: [{ start: 3, end: 4 }] },
                { path: "apps/website/src/lib/c.ts", ranges: [] },
            ]);

            expect(plan[0]?.mutate).toEqual(["src/lib/a.ts", "src/lib/c.ts"]);
        });

        it("escapes the glob characters of a [slug] path, with and without a range", () => {
            const plan = planTargets([
                { path: "apps/website/src/app/blog/tag/[tag]/page.tsx", ranges: [{ start: 2, end: 5 }] },
                { path: "apps/website/src/app/blog/author/[authorId]/page.tsx", ranges: [] },
            ]);

            expect(plan[0]?.mutate).toEqual([
                "src/app/blog/author/[[]authorId[]]/page.tsx",
                "src/app/blog/tag/[[]tag[]]/page.tsx:2-5",
            ]);
            expect(plan[0]?.files).toEqual([
                "apps/website/src/app/blog/author/[authorId]/page.tsx",
                "apps/website/src/app/blog/tag/[tag]/page.tsx",
            ]);
        });

        it("escapes a [[...path]] catch-all path", () => {
            const plan = planTargets([
                { path: "apps/website/src/app/markdown/[[...path]]/route.ts", ranges: [{ start: 1, end: 1 }] },
            ]);

            expect(plan[0]?.mutate).toEqual(["src/app/markdown/[[][[]...path[]][]]/route.ts:1-1"]);
        });

        it("drops files that are not mutable sources, and returns no target when none is", () => {
            expect(
                planTargets([
                    { path: "apps/website/src/lib/a.test.ts", ranges: [{ start: 1, end: 2 }] },
                    { path: "README.md", ranges: [{ start: 1, end: 2 }] },
                    { path: "apps/matrix-rain-showcase/src/x.ts", ranges: [{ start: 1, end: 2 }] },
                ]),
            ).toEqual([]);
        });
    });

    describe("escapeGlob", () => {
        it.each([
            ["src/lib/a.ts", "src/lib/a.ts"],
            ["src/[tag]/page.tsx", "src/[[]tag[]]/page.tsx"],
            ["src/[[...path]]/route.ts", "src/[[][[]...path[]][]]/route.ts"],
            ["src/(group)/a*b?.ts", "src/[(]group[)]/a[*]b[?].ts"],
            ["src/{a}/!x.ts", "src/[{]a[}]/[!]x.ts"],
        ])("turns %s into %s", (path, expected) => {
            expect(escapeGlob(path)).toBe(expected);
        });
    });

    describe("toMutableSource", () => {
        it.each([
            "apps/website/src/lib/a.ts",
            "apps/website/src/components/x/x.tsx",
            "apps/labs-hub/src/lib/a.ts",
            "packages/matrix-design-system/src/atoms/button/button.tsx",
            "packages/labs-catalog/src/catalog.ts",
            "apps/website/src/components/x/index.ts",
        ])("accepts %s", (repoPath) => {
            expect(toMutableSource(repoPath)).toBeDefined();
        });

        it.each([
            "apps/website/src/lib/a.test.ts",
            "apps/website/src/components/x/x.test.tsx",
            "apps/website/src/lib/a.spec.ts",
            "packages/matrix-design-system/src/atoms/button/button.stories.tsx",
            "apps/website/src/types/globals.d.ts",
            "apps/website/src/test-utils/index.ts",
            "packages/matrix-design-system/src/test-utils/render.tsx",
            "apps/website/e2e/home.spec.ts",
            "apps/website/scripts/x.ts",
            "apps/website/src/content/blog/x/content.mdx",
            "apps/website/src/styles.css",
            "apps/matrix-rain-showcase/src/x.ts",
            "apps/website-extra/src/x.ts",
            "packages/mutation-testing/src/diff.ts",
        ])("rejects %s", (repoPath) => {
            expect(toMutableSource(repoPath)).toBeUndefined();
        });

        it("returns the workspace and the path inside it", () => {
            expect(toMutableSource("apps/labs-hub/src/lib/a.ts")).toEqual({
                workspace: { directory: "apps/labs-hub", name: "labs-hub" },
                path: "src/lib/a.ts",
            });
        });
    });
});
