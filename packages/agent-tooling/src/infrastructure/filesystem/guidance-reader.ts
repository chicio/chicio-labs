import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { GuidanceReader } from "../../application/ports/guidance-reader.ts";

export function guidanceReader(root: string): GuidanceReader {
    const base = join(root, "packages/agent-tooling");
    return {
        template: () => readFileSync(join(base, "instructions/AGENTS.template.md"), "utf8"),
        nativeRules: () =>
            readdirSync(join(base, "rules/claude-code"))
                .filter((name) => name.endsWith(".md"))
                .sort()
                .map((name) => ({
                    name,
                    body: readFileSync(join(base, "rules/claude-code", name), "utf8"),
                    paths: [],
                })),
    };
}
