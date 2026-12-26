import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function render(source) {
    const path = `packages/agent-tooling/project/${source}`;
    const body = readFileSync(resolve(import.meta.dirname, "../project", source), "utf8");
    return `<!-- Generated from ${path}. Run npm run agents:generate after editing the source. -->\n\n${body}`;
}

export function syncInstructions(root, checkOnly) {
    const outputs = {
        "AGENTS.md": render("instructions.md"),
        "CLAUDE.md": "@AGENTS.md\n\n" + render("providers/claude-code/instructions.md"),
    };
    const changed = [];
    for (const [file, content] of Object.entries(outputs)) {
        const path = resolve(root, file);
        try {
            if (readFileSync(path, "utf8") === content) {
                continue;
            }
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }
        changed.push(file);
        if (!checkOnly) {
            writeFileSync(path, content);
        }
    }
    return changed;
}

if (import.meta.main) {
    const checkOnly = process.argv.includes("--check");
    const changed = syncInstructions(resolve(import.meta.dirname, "../../.."), checkOnly);
    if (checkOnly && changed.length) {
        console.error(`Run npm run agents:generate to update ${changed.join(", ")}`);
        process.exitCode = 1;
    }
}
