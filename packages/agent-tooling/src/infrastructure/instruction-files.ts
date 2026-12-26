import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { templatePath } from "../domain/project-instructions.ts";
import type { InstructionStore } from "../application/project-instructions.ts";

export function instructionFiles(sourceRoot: string, outputRoot: string): InstructionStore {
    return {
        readTemplate(file) {
            return readFileSync(resolve(sourceRoot, templatePath(file)), "utf8");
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
