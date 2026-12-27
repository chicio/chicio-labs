import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { GuidanceReader } from "../../application/ports/guidance-reader.ts";

function metadata(body: string) {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(body);
    if (!match && body.startsWith("---")) {
        throw new Error("Unclosed frontmatter");
    }
    return match ? parse(match[1]) : {};
}

export function readRules(root: string) {
    const ruleDir = join(root, "packages/agent-tooling/rules");
    const rules = readdirSync(ruleDir)
        .filter((name) => name.endsWith(".md"))
        .sort()
        .map((name) => {
            const body = readFileSync(join(ruleDir, name), "utf8");
            const { paths = [] } = metadata(body);
            if (!Array.isArray(paths) || !paths.every((value) => typeof value === "string")) {
                throw new Error(`Invalid rule paths in ${name}`);
            }
            return { name, body, paths };
        });
    return rules;
}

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
        sharedRules: () => readRules(root),
    };
}
