import { describe, expect, it } from "vitest";
import { formatOutcome, readSurvivors, sortSurvivors, summarizeReplacement, type SurvivingMutant } from "./report";

const mutant = (
    status: string,
    line: number,
    column: number,
    mutatorName = "ConditionalExpression",
    replacement = "false",
) => ({
    id: `${line}-${column}`,
    mutatorName,
    replacement,
    status,
    location: { start: { line, column }, end: { line, column: column + 4 } },
});

const survivor = (overrides: Partial<SurvivingMutant> = {}): SurvivingMutant => ({
    file: "apps/website/src/lib/x.ts",
    line: 12,
    column: 9,
    mutator: "ConditionalExpression",
    replacement: "false",
    status: "Survived",
    ...overrides,
});

describe("report", () => {
    describe("readSurvivors", () => {
        it("keeps Survived, NoCoverage and Timeout mutants and drops every other status", () => {
            const json = JSON.stringify({
                files: {
                    "src/lib/x.ts": {
                        mutants: [
                            mutant("Killed", 1, 1),
                            mutant("Survived", 2, 3),
                            mutant("NoCoverage", 4, 5),
                            mutant("Timeout", 6, 1),
                            mutant("Ignored", 7, 1),
                            mutant("CompileError", 8, 1),
                            mutant("RuntimeError", 9, 1),
                        ],
                    },
                },
            });

            expect(readSurvivors("apps/website", json)).toEqual([
                survivor({ file: "apps/website/src/lib/x.ts", line: 2, column: 3 }),
                survivor({ file: "apps/website/src/lib/x.ts", line: 4, column: 5, status: "NoCoverage" }),
                survivor({ file: "apps/website/src/lib/x.ts", line: 6, column: 1, status: "Timeout" }),
            ]);
        });

        it("reads a Timeout as a Surviving Mutant, because a mutant that reruns the whole suite can time out unnoticed", () => {
            const json = JSON.stringify({
                files: { "src/app/page.tsx": { mutants: [mutant("Timeout", 7, 12, "StringLiteral", '""')] } },
            });

            expect(readSurvivors("apps/website", json)).toEqual([
                survivor({
                    file: "apps/website/src/app/page.tsx",
                    line: 7,
                    column: 12,
                    mutator: "StringLiteral",
                    replacement: '""',
                    status: "Timeout",
                }),
            ]);
        });

        it("makes the path relative to the repository and reads the mutator and replacement", () => {
            const json = JSON.stringify({
                files: { "src/validate.ts": { mutants: [mutant("Survived", 3, 2, "BlockStatement", "{}")] } },
            });

            expect(readSurvivors("packages/labs-catalog", json)).toEqual([
                survivor({
                    file: "packages/labs-catalog/src/validate.ts",
                    line: 3,
                    column: 2,
                    mutator: "BlockStatement",
                    replacement: "{}",
                }),
            ]);
        });

        it("returns nothing for a report whose files have no survivors", () => {
            const json = JSON.stringify({ files: { "src/a.ts": { mutants: [mutant("Killed", 1, 1)] } } });

            expect(readSurvivors("apps/website", json)).toEqual([]);
        });

        it("treats a mutant without a replacement as an empty one", () => {
            const json = JSON.stringify({
                files: { "src/a.ts": { mutants: [{ ...mutant("Survived", 1, 1), replacement: undefined }] } },
            });

            expect(readSurvivors("apps/website", json)[0]?.replacement).toBe("");
        });

        it("rejects text that is not a mutation report", () => {
            expect(() => readSurvivors("apps/website", "{}")).toThrow("The mutation report has no files");
            expect(() => readSurvivors("apps/website", "null")).toThrow("The mutation report has no files");
            expect(() => readSurvivors("apps/website", "not json")).toThrow();
        });
    });

    describe("summarizeReplacement", () => {
        it("trims, puts the code on one line and cuts it to 60 characters", () => {
            expect(summarizeReplacement("  a\n    b  ")).toBe("a b");
            expect(summarizeReplacement("x".repeat(80))).toBe("x".repeat(60));
            expect(summarizeReplacement("x".repeat(60))).toBe("x".repeat(60));
            expect(summarizeReplacement(undefined)).toBe("");
        });
    });

    describe("sortSurvivors", () => {
        it("orders by file, then line, then column, without touching the input", () => {
            const input = [
                survivor({ file: "b.ts", line: 1, column: 1 }),
                survivor({ file: "a.ts", line: 9, column: 1 }),
                survivor({ file: "a.ts", line: 2, column: 7 }),
                survivor({ file: "a.ts", line: 2, column: 3 }),
            ];

            expect(sortSurvivors(input).map(({ file, line, column }) => `${file}:${line}:${column}`)).toEqual([
                "a.ts:2:3",
                "a.ts:2:7",
                "a.ts:9:1",
                "b.ts:1:1",
            ]);
            expect(input[0]?.file).toBe("b.ts");
        });
    });

    describe("formatOutcome", () => {
        it("prints the block agents read: status, count, then one numbered line per Surviving Mutant", () => {
            const output = formatOutcome({
                status: "ran",
                survivors: [
                    survivor({
                        line: 20,
                        column: 5,
                        mutator: "BlockStatement",
                        replacement: "{}",
                        status: "NoCoverage",
                    }),
                    survivor(),
                ],
            });

            expect(output).toBe(
                [
                    "Mutation testing: ran",
                    "Surviving Mutants: 2",
                    "M1 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false",
                    "M2 apps/website/src/lib/x.ts:20:5 BlockStatement → {} (no coverage)",
                ].join("\n"),
            );
        });

        it("suffixes a mutant Stryker reported as Timeout with (timeout), next to (no coverage)", () => {
            const output = formatOutcome({
                status: "ran",
                survivors: [
                    survivor({ file: "apps/website/src/app/offline/page.tsx", line: 7, column: 12, status: "Timeout" }),
                    survivor({ line: 20, column: 5, status: "NoCoverage" }),
                    survivor(),
                ],
            });

            expect(output).toBe(
                [
                    "Mutation testing: ran",
                    "Surviving Mutants: 3",
                    "M1 apps/website/src/app/offline/page.tsx:7:12 ConditionalExpression → false (timeout)",
                    "M2 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false",
                    "M3 apps/website/src/lib/x.ts:20:5 ConditionalExpression → false (no coverage)",
                ].join("\n"),
            );
        });

        it("says Surviving Mutants: 0 after a run with none", () => {
            expect(formatOutcome({ status: "ran", survivors: [] })).toBe("Mutation testing: ran\nSurviving Mutants: 0");
        });

        it("prints a skip and an error as a single first line, on one line", () => {
            expect(formatOutcome({ status: "skipped", reason: "no changed lines" })).toBe(
                "Mutation testing: skipped (no changed lines)",
            );
            expect(formatOutcome({ status: "error", reason: "boom\n  at line 3" })).toBe(
                "Mutation testing: error (boom at line 3)",
            );
        });
    });
});
