import { CLASS_NAME_IGNORER_NAME } from "./class-name-ignorer";

export interface StrykerConfigOptions {
    /** What Stryker must not copy into its sandbox, on top of its own defaults (node_modules, .git, reports, …). */
    ignorePatterns?: string[];
    /** The files to mutate when the command line gives none. */
    mutate?: string[];
    /** The number of Vitest workers, instead of the `STRYKER_CONCURRENCY` variable or 4. */
    concurrency?: number;
}

export const DEFAULT_MUTATE = [
    "src/**/*.{ts,tsx}",
    "!src/**/*.test.{ts,tsx}",
    "!src/**/*.spec.{ts,tsx}",
    "!src/**/*.stories.tsx",
    "!src/**/*.d.ts",
    "!src/test-utils/**",
    "!src/**/index.ts",
];

const DEFAULT_CONCURRENCY = 4;

/** Stryker loads plugins by name, so the ignorer is addressed by the file the build puts next to this one. */
const CLASS_NAME_IGNORER_MODULE = new URL("class-name-ignorer.mjs", import.meta.url).href;

export const resolveConcurrency = (environment: Record<string, string | undefined>): number => {
    const requested = Number.parseInt(environment["STRYKER_CONCURRENCY"] ?? "", 10);

    return Number.isInteger(requested) && requested > 0 ? requested : DEFAULT_CONCURRENCY;
};

/**
 * The Stryker options every Vitest workspace shares. Setting `plugins` replaces Stryker's `@stryker-mutator/*`
 * default, so the Vitest runner is listed next to the ignorer. There is no TypeScript checker, and the temp
 * directory stays at its default inside the workspace: outside the repository, module resolution breaks.
 * `related: false` makes the dry run execute the workspace's whole suite, not only the tests that import a mutated
 * file: with the default, a mutated file no test reaches makes Stryker fail with "No tests were executed" instead of
 * reporting its mutants as NoCoverage. Mutants still run only against the tests that cover them (`perTest`).
 */
export const createStrykerConfig = (
    options: StrykerConfigOptions = {},
    environment: Record<string, string | undefined> = process.env,
) => ({
    testRunner: "vitest",
    vitest: { configFile: "vitest.config.ts", related: false },
    coverageAnalysis: "perTest",
    plugins: ["@stryker-mutator/vitest-runner", CLASS_NAME_IGNORER_MODULE],
    ignorers: [CLASS_NAME_IGNORER_NAME],
    reporters: ["json", "clear-text"],
    cleanTempDir: "always",
    concurrency: options.concurrency ?? resolveConcurrency(environment),
    mutate: options.mutate ?? DEFAULT_MUTATE,
    ignorePatterns: options.ignorePatterns ?? [],
});
