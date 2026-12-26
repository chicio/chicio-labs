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
        for (const entry of readdirSync(path)) {
            if (entry.startsWith(".")) {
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
