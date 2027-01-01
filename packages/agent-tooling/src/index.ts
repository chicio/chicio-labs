import { codexDeliveryBindings, codexResponses } from "./generation/infrastructure/adapters/codex/delivery.ts";
import { readFileSync } from "node:fs";
import { readDeliveryPolicies } from "./generation/infrastructure/filesystem/delivery-policies.ts";
import { mutationCommand, checkBindings } from "./generation/infrastructure/adapters/shared/delivery-policies.ts";
import { readDelivery } from "./generation/infrastructure/filesystem/delivery.ts";
import { deliveryContracts } from "./generation/infrastructure/adapters/shared/delivery-response-contracts.ts";
import { claudeDelivery } from "./generation/infrastructure/adapters/claude-code/delivery.ts";
import { candidateResponse } from "./integration/candidate-response.ts";
import { resolve } from "node:path";
import { createAgentTooling } from "./generation/composition-root.ts";

const check = process.argv[2] === "--check";

if (process.argv.length !== (check ? 3 : 2)) {
    throw new Error("Expected no arguments or --check");
}

const root = resolve(import.meta.dirname, "../../..");
const base = resolve(import.meta.dirname, "..");
const delivery = readDelivery(root, base);
const policies = readDeliveryPolicies(resolve(base, "sdlc/policies"));
const workflow = "ai-plugins/claude-code/" + delivery.plugin + "/workflows/workflow.js";
const sources = {
    policies,
    template: readFileSync(resolve(base, "providers/claude-code/sdlc/SKILL.template.md"), "utf8"),
    workflow,
    source: readFileSync(resolve(root, workflow), "utf8"),
};
const contracts = deliveryContracts(delivery, candidateResponse.schema);
const tooling = createAgentTooling(
    root,
    {
        ...checkBindings(delivery),
        mutationCommand: mutationCommand(delivery),
        candidateResponse: candidateResponse.instructions,
    },
    [...claudeDelivery(sources, delivery, contracts), codexResponses(delivery, contracts)],
    codexDeliveryBindings(policies, delivery),
);

if (check) {
    const changes = tooling.check();
    if (changes.length) {
        console.error("Run npm run agents:generate to update " + changes.map((file) => file.path).join(", "));
        process.exitCode = 1;
    }
} else {
    tooling.generate();
}
