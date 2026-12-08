import { parseArguments } from "./arguments";
import { parseChangedLines } from "./diff";
import { formatOutcome, readSurvivors, type MutationOutcome, type SurvivingMutant } from "./report";
import { planTargets, type WorkspaceTarget } from "./targets";

/** Everything the runner does to the outside world, so the logic above it can be tested with fakes. */
export interface RunEnvironment {
    /** Runs git in the repository root and returns its stdout; rejects when git fails. */
    git: (args: string[]) => Promise<string>;
    /** Runs a command with its output passed through to ours, and resolves with its exit code. */
    run: (command: string, args: string[], directory: string) => Promise<number>;
    /** The text of a file in the repository, or `undefined` when it does not exist. */
    readFile: (repoPath: string) => Promise<string | undefined>;
    /** Deletes a directory and everything in it; a missing directory is not an error. */
    removeDirectory: (repoPath: string) => Promise<void>;
    /** Deletes a directory only when it is empty; a missing or non-empty directory is not an error. */
    removeEmptyDirectory: (repoPath: string) => Promise<void>;
}

export interface RunResult {
    outcome: MutationOutcome;
    /** The text to print: it ends with the block the agents read. */
    output: string;
    exitCode: 0 | 1;
}

const REPORT_DIRECTORY = "reports/mutation";

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Stryker's binary in the repository root's `node_modules/.bin`, addressed from the workspace. It is spawned directly
 * rather than through `npx`, which hands its arguments to `sh -c`: the shell would expand a glob-escaped Next.js
 * dynamic segment such as `[[]tag[]]` back into the literal `[tag]`, which Stryker then reads as a character class.
 */
const strykerCommand = (directory: string): string =>
    `${directory
        .split("/")
        .map(() => "..")
        .join("/")}/node_modules/.bin/stryker`;

const strykerArguments = (target: WorkspaceTarget): string[] => ["run", "--mutate", target.mutate.join(",")];

const buildArguments = (plan: readonly WorkspaceTarget[]): string[] => [
    "--no-install",
    "turbo",
    "run",
    "build",
    ...plan.map((target) => `--filter=${target.workspace.name}^...`),
];

const runWorkspace = async (target: WorkspaceTarget, environment: RunEnvironment): Promise<SurvivingMutant[]> => {
    const { directory, name } = target.workspace;
    const reportPath = `${directory}/${REPORT_DIRECTORY}/mutation.json`;

    try {
        await environment.removeDirectory(`${directory}/${REPORT_DIRECTORY}`);

        const exitCode = await environment.run(strykerCommand(directory), strykerArguments(target), directory);

        if (exitCode !== 0) {
            throw new Error(`Stryker exited with code ${exitCode} in ${name}`);
        }

        const reportJson = await environment.readFile(reportPath);

        if (reportJson === undefined) {
            throw new Error(`Stryker wrote no report at ${reportPath}`);
        }

        return readSurvivors(directory, reportJson);
    } finally {
        await environment.removeDirectory(`${directory}/${REPORT_DIRECTORY}`);
        await environment.removeEmptyDirectory(`${directory}/reports`);
        await environment.removeDirectory(`${directory}/.stryker-tmp`);
    }
};

const execute = async (argv: readonly string[], environment: RunEnvironment): Promise<MutationOutcome> => {
    const request = parseArguments(argv);
    const files =
        request.kind === "changed"
            ? parseChangedLines(
                  await environment.git([
                      "-c",
                      "core.quotepath=off",
                      "diff",
                      "-U0",
                      "--no-color",
                      "--no-ext-diff",
                      "--diff-filter=ACMR",
                      request.base,
                  ]),
              )
            : request.files;
    const plan = planTargets(files);

    if (plan.length === 0) {
        return {
            status: "skipped",
            reason:
                request.kind === "changed"
                    ? `no changed lines in the source files of the Vitest workspaces since ${request.base}`
                    : "none of the given paths is a source file of a Vitest workspace",
        };
    }

    for (const file of plan.flatMap((target) => target.files)) {
        if ((await environment.readFile(file)) === undefined) {
            throw new Error(`${file} does not exist, so there is nothing to mutate`);
        }
    }

    const buildExitCode = await environment.run("npx", buildArguments(plan), ".");

    if (buildExitCode !== 0) {
        throw new Error(`turbo run build exited with code ${buildExitCode}`);
    }

    const survivors: SurvivingMutant[] = [];

    for (const target of plan) {
        survivors.push(...(await runWorkspace(target, environment)));
    }

    return { status: "ran", survivors };
};

/** Runs mutation testing as the command line describes it. Never throws: a failure is the `error` outcome. */
export const runMutationTesting = async (argv: readonly string[], environment: RunEnvironment): Promise<RunResult> => {
    let outcome: MutationOutcome;

    try {
        outcome = await execute(argv, environment);
    } catch (error) {
        outcome = { status: "error", reason: describeError(error) };
    }

    return { outcome, output: formatOutcome(outcome), exitCode: outcome.status === "error" ? 1 : 0 };
};
