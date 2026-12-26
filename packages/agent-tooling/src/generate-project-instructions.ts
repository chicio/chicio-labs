import { resolve } from "node:path";
import { checkProjectInstructions, generateProjectInstructions } from "./application/project-instructions.ts";
import { instructionFiles } from "./infrastructure/instruction-files.ts";
import { readGuidance, syncArtifacts } from "./infrastructure/shared-guidance-files.ts";
import { sharedArtifacts } from "./application/shared-guidance.ts";

const root = resolve(import.meta.dirname, "../../..");
const guidance = readGuidance(root);
const outputs = sharedArtifacts(guidance);
const files = instructionFiles(root, root, guidance.rules);
if (process.argv[2] === "--check") {
    const changed = [...checkProjectInstructions(files), ...syncArtifacts(root, outputs, true)];
    if (changed.length) {
        console.error(`Run npm run agents:generate to update ${changed.join(", ")}`);
        process.exitCode = 1;
    }
} else if (process.argv.length === 2) {
    syncArtifacts(root, outputs, false);
    generateProjectInstructions(files);
} else {
    throw new Error("Expected no arguments or --check");
}
