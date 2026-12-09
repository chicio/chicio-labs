import { describe, expect, it } from "vitest";
import { CLASS_NAME_IGNORER_NAME } from "./class-name-ignorer";
import { createStrykerConfig, DEFAULT_MUTATE, resolveConcurrency } from "./stryker-config";

describe("stryker-config", () => {
    describe("createStrykerConfig", () => {
        const config = createStrykerConfig({}, {});

        it("runs Vitest with per-test coverage, the dry run on the whole suite and no TypeScript checker", () => {
            expect(config.testRunner).toBe("vitest");
            expect(config.vitest).toEqual({ configFile: "vitest.config.ts", related: false });
            expect(config.coverageAnalysis).toBe("perTest");
            expect(config).not.toHaveProperty("checkers");
        });

        it("writes the JSON report the runner reads, and the table people read", () => {
            expect(config.reporters).toEqual(["json", "clear-text"]);
        });

        it("always cleans the sandbox and keeps it at Stryker's default place inside the workspace", () => {
            expect(config.cleanTempDir).toBe("always");
            expect(config).not.toHaveProperty("tempDirName");
        });

        it("lists the Vitest runner next to the className ignorer, because plugins replaces the default", () => {
            expect(config.plugins[0]).toBe("@stryker-mutator/vitest-runner");
            expect(config.plugins[1]).toMatch(/^file:\/\/.*\/class-name-ignorer\.mjs$/);
            expect(config.ignorers).toEqual([CLASS_NAME_IGNORER_NAME]);
        });

        it("mutates the sources but never tests, stories, declarations, test utilities or barrels", () => {
            expect(config.mutate).toBe(DEFAULT_MUTATE);
            expect(DEFAULT_MUTATE).toEqual(
                expect.arrayContaining([
                    "src/**/*.{ts,tsx}",
                    "!src/**/*.test.{ts,tsx}",
                    "!src/**/*.spec.{ts,tsx}",
                    "!src/**/*.stories.tsx",
                    "!src/**/*.d.ts",
                    "!src/test-utils/**",
                    "!src/**/index.ts",
                ]),
            );
        });

        it("takes the workspace's own mutate globs and ignore patterns", () => {
            const custom = createStrykerConfig({ mutate: ["src/lib/**/*.ts"], ignorePatterns: ["brand", "e2e"] }, {});

            expect(custom.mutate).toEqual(["src/lib/**/*.ts"]);
            expect(custom.ignorePatterns).toEqual(["brand", "e2e"]);
        });

        it("keeps Stryker's own timeout unless the workspace raises it, and never ignores static mutants", () => {
            expect(config.timeoutMS).toBe(5000);
            expect(createStrykerConfig({ timeoutMS: 180000 }, {}).timeoutMS).toBe(180000);
            expect(config).not.toHaveProperty("ignoreStatic");
        });

        it("ignores nothing extra by default", () => {
            expect(config.ignorePatterns).toEqual([]);
        });

        it("takes concurrency from the options first, then the environment, then 4", () => {
            expect(createStrykerConfig({ concurrency: 2 }, { STRYKER_CONCURRENCY: "8" }).concurrency).toBe(2);
            expect(createStrykerConfig({}, { STRYKER_CONCURRENCY: "8" }).concurrency).toBe(8);
            expect(config.concurrency).toBe(4);
        });
    });

    describe("resolveConcurrency", () => {
        it.each([
            ["3", 3],
            ["", 4],
            ["0", 4],
            ["-2", 4],
            ["many", 4],
            ["2.5", 2],
        ])("reads %j as %d", (value, expected) => {
            expect(resolveConcurrency({ STRYKER_CONCURRENCY: value })).toBe(expected);
        });

        it("defaults to 4 when the variable is unset", () => {
            expect(resolveConcurrency({})).toBe(4);
        });
    });
});
