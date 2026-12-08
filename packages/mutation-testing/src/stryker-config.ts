import { CLASS_NAME_IGNORER_NAME } from "./class-name-ignorer";

export interface StrykerConfigOptions {
    /** What Stryker must not copy into its sandbox, on top of its own defaults (node_modules, .git, reports, …). */
    ignorePatterns?: string[];
    /** The files to mutate when the command line gives none. */
    mutate?: string[];
    /** The number of Vitest workers, instead of the `STRYKER_CONCURRENCY` variable or 4. */
    concurrency?: number;
    /**
     * Stryker's `timeoutMS`, the fixed part of the time a mutant may run: its timeout is
     * `timeoutFactor × (the time of the tests that cover it) + timeoutMS + the dry run's overhead`. Raise it in a
     * workspace whose whole suite takes long to run: see the doc comment of `createStrykerConfig`.
     */
    timeoutMS?: number;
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

/** Stryker's own default. */
const DEFAULT_TIMEOUT_MS = 5000;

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
 *
 * `related: false` makes the dry run execute the workspace's whole suite, not only the tests that import a mutated
 * file: with the default, a mutated file no test reaches makes Stryker fail with "No tests were executed" instead of
 * reporting its mutants. What Stryker then does with a mutant depends on what it knows about it:
 * - A mutant in code a test runs inside a function or a component is run against the tests that cover it
 *   (`perTest`), which is fast.
 * - A static mutant, in code that runs when a module loads (a page's `export const metadata`, a configuration
 *   object, a module-level array), cannot be hot-swapped, so Stryker reloads and reruns the whole suite for it.
 * - When no test loads any mutated file of the run, Stryker has no coverage data at all, so it runs every test
 *   against every mutant and reports it `Survived`, not `NoCoverage` (`NoCoverage` appears only when the run has
 *   coverage data for another file).
 *
 * The last two rerun the whole suite. In the website that is about 85 seconds alone and about two minutes with four
 * at once (measured: 4 static mutants in 118 s, 8 mutants of an unreached file in 244 s, in two waves of four, so
 * about 30 s each on top of the dry run). A mutant's timeout is `timeoutFactor × net time + timeoutMS + the dry run's
 * overhead`, about 95 s by default, so every such mutant would time out and Stryker would report it `Timeout`, which
 * it counts as detected. A workspace like that passes a larger `timeoutMS`, measured at the default concurrency (the
 * website's is 180000, a timeout of about 4.5 minutes). `ignoreStatic` stays off: it would mark static mutants
 * `Ignored`, which takes them out of the report. The runner also lists a `Timeout` as a Surviving Mutant, as a safety
 * net.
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
    timeoutMS: options.timeoutMS ?? DEFAULT_TIMEOUT_MS,
    mutate: options.mutate ?? DEFAULT_MUTATE,
    ignorePatterns: options.ignorePatterns ?? [],
});
