import { describe, expect, it } from "vitest";
import { runMutationTesting, type RunEnvironment } from "./run";

const diff = [
    "diff --git a/apps/website/src/lib/x.ts b/apps/website/src/lib/x.ts",
    "--- a/apps/website/src/lib/x.ts",
    "+++ b/apps/website/src/lib/x.ts",
    "@@ -10,2 +10,3 @@",
    "+a",
    "diff --git a/packages/labs-catalog/src/validate.ts b/packages/labs-catalog/src/validate.ts",
    "--- a/packages/labs-catalog/src/validate.ts",
    "+++ b/packages/labs-catalog/src/validate.ts",
    "@@ -1 +1 @@",
    "+b",
    "diff --git a/apps/website/src/lib/x.test.ts b/apps/website/src/lib/x.test.ts",
    "--- a/apps/website/src/lib/x.test.ts",
    "+++ b/apps/website/src/lib/x.test.ts",
    "@@ -1 +1 @@",
    "+t",
    "",
].join("\n");

const reportOf = (file: string, mutants: object[]): string => JSON.stringify({ files: { [file]: { mutants } } });

const survived = (line: number, column: number, mutatorName: string, replacement: string, status = "Survived") => ({
    mutatorName,
    replacement,
    status,
    location: { start: { line, column } },
});

interface Fake {
    environment: RunEnvironment;
    calls: string[];
    gitArguments: string[][];
}

const fake = (
    options: {
        gitOutput?: string | Error;
        exitCodes?: Record<string, number>;
        reports?: Record<string, string | undefined>;
        missingSources?: string[];
    } = {},
): Fake => {
    const calls: string[] = [];
    const gitArguments: string[][] = [];
    const environment: RunEnvironment = {
        git: async (args) => {
            gitArguments.push(args);

            if (options.gitOutput instanceof Error) {
                throw options.gitOutput;
            }

            return options.gitOutput ?? "";
        },
        run: async (command, args, directory) => {
            const label = command.endsWith("/stryker") ? `stryker ${directory}` : "build";

            calls.push(`${label}: ${command} ${args.join(" ")}`);

            return options.exitCodes?.[label] ?? 0;
        },
        readFile: async (repoPath) => {
            if (repoPath.endsWith("mutation.json")) {
                return options.reports?.[repoPath];
            }

            return options.missingSources?.includes(repoPath) ? undefined : "";
        },
        removeDirectory: async (repoPath) => {
            calls.push(`rm ${repoPath}`);
        },
        removeEmptyDirectory: async (repoPath) => {
            calls.push(`rmdir ${repoPath}`);
        },
    };

    return { environment, calls, gitArguments };
};

describe("run", () => {
    describe("runMutationTesting with --changed", () => {
        it("diffs the base against the working tree with no context lines", async () => {
            const { environment, gitArguments } = fake({ gitOutput: "" });

            await runMutationTesting(["--changed", "abc123"], environment);

            expect(gitArguments).toEqual([
                [
                    "-c",
                    "core.quotepath=off",
                    "diff",
                    "-U0",
                    "--no-color",
                    "--no-ext-diff",
                    "--diff-filter=ACMR",
                    "abc123",
                ],
            ]);
        });

        it("skips, without building or starting Stryker, when no mutable source changed", async () => {
            const { environment, calls } = fake({ gitOutput: "" });

            const result = await runMutationTesting(["--changed", "abc123"], environment);

            expect(result.outcome.status).toBe("skipped");
            expect(result.output).toBe(
                "Mutation testing: skipped (no changed lines in the source files of the Vitest workspaces since abc123)",
            );
            expect(result.exitCode).toBe(0);
            expect(calls).toEqual([]);
        });

        it("builds every target workspace's dependencies once, then runs Stryker in each with workspace-relative ranges", async () => {
            const { environment, calls } = fake({
                gitOutput: diff,
                reports: {
                    "apps/website/reports/mutation/mutation.json": reportOf("src/lib/x.ts", [
                        survived(12, 9, "ConditionalExpression", "false"),
                    ]),
                    "packages/labs-catalog/reports/mutation/mutation.json": reportOf("src/validate.ts", []),
                },
            });

            const result = await runMutationTesting(["--changed", "abc123"], environment);

            expect(calls.filter((call) => !call.startsWith("rm"))).toEqual([
                "build: npx --no-install turbo run build --filter=website^... --filter=labs-catalog^...",
                "stryker apps/website: ../../node_modules/.bin/stryker run --mutate src/lib/x.ts:10-12",
                "stryker packages/labs-catalog: ../../node_modules/.bin/stryker run --mutate src/validate.ts:1-1",
            ]);
            expect(result.exitCode).toBe(0);
            expect(result.output).toBe(
                [
                    "Mutation testing: ran",
                    "Surviving Mutants: 1",
                    "M1 apps/website/src/lib/x.ts:12:9 ConditionalExpression → false",
                ].join("\n"),
            );
        });

        it("numbers the Surviving Mutants of all workspaces together, in file and line order", async () => {
            const { environment } = fake({
                gitOutput: diff,
                reports: {
                    "apps/website/reports/mutation/mutation.json": reportOf("src/lib/x.ts", [
                        survived(30, 1, "StringLiteral", '""', "NoCoverage"),
                    ]),
                    "packages/labs-catalog/reports/mutation/mutation.json": reportOf("src/validate.ts", [
                        survived(2, 4, "EqualityOperator", "!=="),
                    ]),
                },
            });

            const result = await runMutationTesting(["--changed", "abc123"], environment);

            expect(result.output.split("\n").slice(2)).toEqual([
                'M1 apps/website/src/lib/x.ts:30:1 StringLiteral → "" (no coverage)',
                "M2 packages/labs-catalog/src/validate.ts:2:4 EqualityOperator → !==",
            ]);
        });

        it("reports a run with no survivor as ran with Surviving Mutants: 0", async () => {
            const { environment } = fake({
                gitOutput: diff,
                reports: {
                    "apps/website/reports/mutation/mutation.json": reportOf("src/lib/x.ts", []),
                    "packages/labs-catalog/reports/mutation/mutation.json": reportOf("src/validate.ts", []),
                },
            });

            const result = await runMutationTesting(["--changed", "abc123"], environment);

            expect(result.output).toBe("Mutation testing: ran\nSurviving Mutants: 0");
            expect(result.exitCode).toBe(0);
        });

        it("reports an error, exit code 1, when git fails", async () => {
            const { environment } = fake({ gitOutput: new Error("git exited with code 128") });

            const result = await runMutationTesting(["--changed", "nonsense"], environment);

            expect(result.outcome).toEqual({ status: "error", reason: "git exited with code 128" });
            expect(result.exitCode).toBe(1);
        });
    });

    describe("runMutationTesting with paths", () => {
        it("does not call git and mutates exactly the given range", async () => {
            const { environment, calls, gitArguments } = fake({
                reports: {
                    "apps/website/reports/mutation/mutation.json": reportOf("src/lib/x.ts", []),
                },
            });

            await runMutationTesting(["apps/website/src/lib/x.ts:10-30"], environment);

            expect(gitArguments).toEqual([]);
            expect(calls).toContain(
                "stryker apps/website: ../../node_modules/.bin/stryker run --mutate src/lib/x.ts:10-30",
            );
        });

        it("mutates a whole file when no range is given, and several paths of one workspace in one run", async () => {
            const { environment, calls } = fake({
                reports: { "apps/website/reports/mutation/mutation.json": reportOf("src/lib/a.ts", []) },
            });

            await runMutationTesting(["apps/website/src/lib/b.ts", "apps/website/src/lib/a.ts:1-5"], environment);

            expect(calls.filter((call) => call.startsWith("stryker"))).toEqual([
                "stryker apps/website: ../../node_modules/.bin/stryker run --mutate src/lib/a.ts:1-5,src/lib/b.ts",
            ]);
        });

        it("escapes the glob characters of a Next.js dynamic segment in the --mutate expression", async () => {
            const { environment, calls } = fake({
                reports: { "apps/website/reports/mutation/mutation.json": reportOf("src/app/x.ts", []) },
            });

            await runMutationTesting(
                [
                    "apps/website/src/app/blog/tag/[tag]/page.tsx:3-9",
                    "apps/website/src/app/markdown/[[...path]]/route.ts",
                ],
                environment,
            );

            expect(calls.filter((call) => call.startsWith("stryker"))).toEqual([
                "stryker apps/website: ../../node_modules/.bin/stryker run --mutate src/app/blog/tag/[[]tag[]]/page.tsx:3-9,src/app/markdown/[[][[]...path[]][]]/route.ts",
            ]);
        });

        it("reports an error, before building, when a target file does not exist", async () => {
            const { environment, calls } = fake({ missingSources: ["apps/website/src/lib/typo.ts"] });

            const result = await runMutationTesting(["apps/website/src/lib/typo.ts"], environment);

            expect(result.outcome.status).toBe("error");
            expect(result.output).toMatch(
                /^Mutation testing: error \(apps\/website\/src\/lib\/typo\.ts does not exist/,
            );
            expect(result.exitCode).toBe(1);
            expect(calls).toEqual([]);
        });

        it("skips when no path is a mutable source", async () => {
            const { environment, calls } = fake();

            const result = await runMutationTesting(["apps/website/src/lib/x.test.ts", "README.md"], environment);

            expect(result.output).toBe(
                "Mutation testing: skipped (none of the given paths is a source file of a Vitest workspace)",
            );
            expect(calls).toEqual([]);
        });
    });

    describe("runMutationTesting failures", () => {
        const reports = { "apps/website/reports/mutation/mutation.json": reportOf("src/lib/x.ts", []) };

        it("reports a usage error, never a skip", async () => {
            const result = await runMutationTesting([], fake().environment);

            expect(result.outcome.status).toBe("error");
            expect(result.output).toMatch(/^Mutation testing: error \(usage:/);
            expect(result.exitCode).toBe(1);
        });

        it("reports an error when the build fails, without starting Stryker", async () => {
            const { environment, calls } = fake({ exitCodes: { build: 1 } });

            const result = await runMutationTesting(["apps/website/src/lib/x.ts"], environment);

            expect(result.output).toBe("Mutation testing: error (turbo run build exited with code 1)");
            expect(result.exitCode).toBe(1);
            expect(calls.some((call) => call.startsWith("stryker"))).toBe(false);
        });

        it("reports an error when Stryker crashes, and stops there", async () => {
            const { environment, calls } = fake({
                exitCodes: { "stryker apps/website": 2 },
                reports,
            });

            const result = await runMutationTesting(
                ["apps/website/src/lib/x.ts", "packages/labs-catalog/src/validate.ts"],
                environment,
            );

            expect(result.output).toBe("Mutation testing: error (Stryker exited with code 2 in website)");
            expect(result.exitCode).toBe(1);
            expect(calls.filter((call) => call.startsWith("stryker"))).toHaveLength(1);
        });

        it("reports an error when the report is missing", async () => {
            const result = await runMutationTesting(["apps/website/src/lib/x.ts"], fake().environment);

            expect(result.output).toBe(
                "Mutation testing: error (Stryker wrote no report at apps/website/reports/mutation/mutation.json)",
            );
            expect(result.exitCode).toBe(1);
        });

        it("reports an error when the report is not a mutation report", async () => {
            const { environment } = fake({
                reports: { "apps/website/reports/mutation/mutation.json": "{}" },
            });

            const result = await runMutationTesting(["apps/website/src/lib/x.ts"], environment);

            expect(result.output).toBe("Mutation testing: error (The mutation report has no files)");
        });

        it("removes a stale report before running and the report and sandbox after, even on a crash", async () => {
            const { environment, calls } = fake({ exitCodes: { "stryker apps/website": 1 } });

            await runMutationTesting(["apps/website/src/lib/x.ts"], environment);

            const workspaceCalls = calls.filter((call) => !call.startsWith("build"));

            expect(workspaceCalls[0]).toBe("rm apps/website/reports/mutation");
            expect(workspaceCalls.slice(2)).toEqual([
                "rm apps/website/reports/mutation",
                "rmdir apps/website/reports",
                "rm apps/website/.stryker-tmp",
            ]);
        });

        it("reports a non-Error failure by its text", async () => {
            const { environment } = fake();

            environment.git = () => Promise.reject("plain text");

            const result = await runMutationTesting(["--changed", "main"], environment);

            expect(result.output).toBe("Mutation testing: error (plain text)");
        });
    });
});
