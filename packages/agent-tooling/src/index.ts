import { readDelivery } from "./generation/infrastructure/filesystem/delivery.ts";
import { readFileSync } from "node:fs";
import { workflowContract } from "./generation/infrastructure/adapters/claude-code/workflow-contract.ts";
import { candidateResponse } from "./integration/candidate-response.ts";
import { resolve } from "node:path";
import { createAgentTooling } from "./generation/composition-root.ts";

const check = process.argv[2] === "--check";

if (process.argv.length !== (check ? 3 : 2)) {
    throw new Error("Expected no arguments or --check");
}

const root = resolve(import.meta.dirname, "../../..");
const delivery = readDelivery(root, resolve(import.meta.dirname, ".."));
const workflow = `ai-plugins/claude-code/${delivery.plugin}/workflows/workflow.js`;
const tooling = createAgentTooling(root, { candidateResponse: candidateResponse.instructions }, [
    workflowContract(workflow, readFileSync(resolve(root, workflow), "utf8"), candidateResponse.schema),
]);

if (check) {
    const changes = tooling.check();
    if (changes.length) {
        console.error("Run npm run agents:generate to update " + changes.map((file) => file.path).join(", "));
        process.exitCode = 1;
    }
} else {
    tooling.generate();
}
