import { describe, expect, it } from "vitest";
import { parseArguments, USAGE } from "./arguments";

describe("arguments", () => {
    describe("parseArguments", () => {
        it("reads --changed <revision>", () => {
            expect(parseArguments(["--changed", "c150b173"])).toEqual({ kind: "changed", base: "c150b173" });
        });

        it("reads --changed=<revision>", () => {
            expect(parseArguments(["--changed=main~2"])).toEqual({ kind: "changed", base: "main~2" });
        });

        it("accepts the revision forms git understands", () => {
            for (const base of ["HEAD", "HEAD~3", "origin/main", "feat/x", "main^", "HEAD@{1}", "v1.2.3"]) {
                expect(parseArguments(["--changed", base])).toEqual({ kind: "changed", base });
            }
        });

        it("rejects --changed without a revision", () => {
            expect(() => parseArguments(["--changed"])).toThrow(/--changed takes exactly one revision/);
        });

        it("rejects --changed= with an empty revision", () => {
            expect(() => parseArguments(["--changed="])).toThrow(/--changed takes exactly one revision/);
        });

        it("rejects a revision that git would read as an option", () => {
            expect(() => parseArguments(["--changed", "--output=/tmp/x"])).toThrow(/exactly one revision/);
        });

        it("rejects a revision with a space or a shell metacharacter", () => {
            expect(() => parseArguments(["--changed", "a b"])).toThrow(/exactly one revision/);
            expect(() => parseArguments(["--changed", "a;b"])).toThrow(/exactly one revision/);
        });

        it("rejects extra arguments after --changed <revision>", () => {
            expect(() => parseArguments(["--changed", "main", "src/a.ts"])).toThrow(/exactly one revision/);
            expect(() => parseArguments(["--changed=main", "src/a.ts"])).toThrow(/exactly one revision/);
        });

        it("reads paths, each with an optional range", () => {
            expect(
                parseArguments(["apps/website/src/lib/a.ts:10-30", "packages/labs-catalog/src/validate.ts"]),
            ).toEqual({
                kind: "paths",
                files: [
                    { path: "apps/website/src/lib/a.ts", ranges: [{ start: 10, end: 30 }] },
                    { path: "packages/labs-catalog/src/validate.ts", ranges: [] },
                ],
            });
        });

        it("rejects an unknown option", () => {
            expect(() => parseArguments(["--fast", "a.ts"])).toThrow(/unknown option --fast/);
        });

        it("explains the usage when there is nothing to do", () => {
            expect(() => parseArguments([])).toThrow(USAGE);
        });

        it("rejects an invalid range in a path", () => {
            expect(() => parseArguments(["a.ts:9-2"])).toThrow(/Invalid line range/);
        });
    });
});
