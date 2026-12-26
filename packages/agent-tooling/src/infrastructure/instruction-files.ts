import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { templatePath } from "../domain/project-instructions.ts";
import type { InstructionStore } from "../application/project-instructions.ts";
import { insertRuleIndex, type Rule } from "../domain/shared-guidance.ts";

export function instructionFiles(sourceRoot: string, outputRoot: string, rules: Rule[]): InstructionStore {
    return {
        readTemplate(file) {
            const template = readFileSync(resolve(sourceRoot, templatePath(file)), "utf8");
            return file === "AGENTS.md" ? insertRuleIndex(template, rules) : template;
        },
        readOutput(file) {
            try {
                return readFileSync(resolve(outputRoot, file), "utf8");
            } catch (error) {
                if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                    return undefined;
                }
                throw error;
            }
        },
        writeOutput({ file, content }) {
            writeFileSync(resolve(outputRoot, file), content);
        },
    };
}
