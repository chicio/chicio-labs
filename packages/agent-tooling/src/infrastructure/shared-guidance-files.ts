import { lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { templatePath } from "../domain/project-instructions.ts";
import { parse } from "yaml";
import { type Artifact, type TemplateReader } from "../application/shared-guidance.ts";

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

export function templates(root: string): TemplateReader {
    return (name) => readFileSync(join(root, templatePath(name)), "utf8");
}

export function syncArtifacts(root: string, outputs: Artifact[], checkOnly: boolean): string[] {
    const expected = new Set(outputs.map((output) => output.path));
    const directories = new Set(outputs.map((output) => dirname(output.path)).filter((dir) => dir !== "."));

    for (const dir of directories) {
        const path = join(root, dir);
        const info = lstatSync(path, { throwIfNoEntry: false });
        if (!info) {
            continue;
        }
        if (!info.isDirectory()) {
            throw new Error(`Expected directory at ${dir}. Review it before regenerating.`);
        }
        if (dir === ".codex") {
            continue;
        }
        for (const entry of readdirSync(path)) {
            if (entry.startsWith(".") || entry === "__pycache__") {
                continue;
            }
            const relative = dir + "/" + entry;
            if (!expected.has(relative) && !directories.has(relative)) {
                throw new Error(`Unmanaged output at ${relative}. Review it before regenerating.`);
            }
        }
    }
    const changed: string[] = [];
    for (const output of outputs) {
        const path = join(root, output.path);
        const stat = lstatSync(path, { throwIfNoEntry: false });
        if ("target" in output) {
            if (stat?.isSymbolicLink() && readlinkSync(path) === output.target) {
                continue;
            }
        } else if (stat?.isFile() && readFileSync(path, "utf8") === output.content) {
            continue;
        }
        changed.push(output.path);
        if (checkOnly) {
            continue;
        }
        if (stat && ("target" in output || !stat.isFile())) {
            throw new Error(`Unexpected file or link at ${output.path}. Review it before regenerating.`);
        }
        mkdirSync(dirname(path), { recursive: true });
        if ("target" in output) {
            symlinkSync(output.target, path);
        } else {
            writeFileSync(path, output.content);
        }
    }
    return changed;
}

export const externalSkillsRoot = "packages/agent-tooling/skills/external";
export function readExternalSkills(root: string) {
    const external = join(root, externalSkillsRoot);
    const lock = JSON.parse(readFileSync(join(external, "skills-lock.json"), "utf8"));
    const installed = join(external, ".agents/skills");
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
            return name;
        });
    return skills;
}
