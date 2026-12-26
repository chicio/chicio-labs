import { resolve } from "node:path";
import { checkProjectInstructions, generateProjectInstructions } from "./application/project-instructions.ts";
import { instructionFiles } from "./infrastructure/instruction-files.ts";

const root = resolve(import.meta.dirname, "../../..");
const files = instructionFiles(root, root);
if (process.argv[2] === "--check") {
    const changed = checkProjectInstructions(files);
    if (changed.length) {
        console.error(`Run npm run agents:generate to update ${changed.join(", ")}`);
        process.exitCode = 1;
    }
} else if (process.argv.length === 2) {
    generateProjectInstructions(files);
} else {
    throw new Error("Expected no arguments or --check");
}
