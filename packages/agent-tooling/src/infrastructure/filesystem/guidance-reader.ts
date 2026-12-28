import { isExecutable } from "./is-executable.ts";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { lstatSync } from "node:fs";
import { parse } from "yaml";
import type { GuidanceReader } from "../../application/ports/guidance-reader.ts";

export function metadata(body: string) {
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

export const externalSkillsRoot = "packages/agent-tooling/skills/external";

export function readExternalSkills(root: string) {
    const external = join(root, externalSkillsRoot);
    const lock = JSON.parse(readFileSync(join(external, "skills-lock.json"), "utf8"));
    const installed = join(external, ".agents/skills");
    const excluded = new Set<string>(JSON.parse(readFileSync(join(external, "exclusions.json"), "utf8")));
    for (const name of readdirSync(installed)) {
        if (!name.startsWith(".") && !Object.hasOwn(lock.skills, name)) {
            throw new Error(`Skill missing from the external lockfile: ${name}`);
        }
    }
    const skills = Object.keys(lock.skills)
        .sort()
        .map((name) => {
            if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
                throw new Error(`Invalid skill name: ${name}`);
            }
            const dir = join(installed, name);
            if (!lstatSync(dir).isDirectory()) {
                throw new Error(`Expected an installed skill directory: ${name}`);
            }
            const body = readFileSync(join(dir, "SKILL.md"), "utf8");
            const fields = metadata(body);
            if (fields["disable-model-invocation"] === true) {
                const config = parse(readFileSync(join(dir, "agents/openai.yaml"), "utf8"));
                if (config?.policy?.allow_implicit_invocation !== false) {
                    throw new Error(`Missing explicit invocation policy for ${name}`);
                }
            }
            if (fields.name !== name || !fields.description) {
                throw new Error(`Invalid skill metadata: ${name}`);
            }
            const files = skillFiles(dir, name, excluded);
            return { name, files };
        });
    return skills;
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
        skills: () => readExternalSkills(root),
    };
}

export function skillFiles(dir: string, name: string, excluded: ReadonlySet<string> = new Set()) {
    return readdirSync(dir, { recursive: true, encoding: "utf8" })
        .sort()
        .flatMap((path) => {
            const file = join(dir, path);
            const info = lstatSync(file);
            if (
                info.isDirectory() ||
                path.split(/[\\/]/).includes("__pycache__") ||
                path.endsWith(".DS_Store") ||
                excluded.has(name + "/" + path.replaceAll("\\", "/"))
            ) {
                return [];
            }
            if (!info.isFile()) {
                throw new Error("Unexpected skill entry " + file);
            }
            return [
                {
                    path: path.replaceAll("\\", "/"),
                    content: readFileSync(file),
                    executable: isExecutable(info.mode),
                },
            ];
        });
}
