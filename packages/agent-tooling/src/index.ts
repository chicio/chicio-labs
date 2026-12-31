import { codexDeliveryBindings, codexResponses } from "./generation/infrastructure/adapters/codex/delivery.ts";
import { checkBindings } from "./generation/infrastructure/filesystem/delivery-policies.ts";
import { readDelivery } from "./generation/infrastructure/filesystem/delivery.ts";
import { deliveryContracts } from "./generation/infrastructure/adapters/shared/delivery-contracts.ts";
import { claudeDelivery } from "./generation/infrastructure/adapters/claude-code/delivery.ts";
import { candidateResponse } from "./integration/candidate-response.ts";
import { resolve } from "node:path";
import { createAgentTooling } from "./generation/composition-root.ts";

const check = process.argv[2] === "--check";

if (process.argv.length !== (check ? 3 : 2)) {
    throw new Error("Expected no arguments or --check");
}

const root = resolve(import.meta.dirname, "../../..");
const delivery = readDelivery(root);
const contracts = deliveryContracts(delivery, candidateResponse.schema);
const tooling = createAgentTooling(
    root,
    { ...checkBindings(delivery), candidateResponse: candidateResponse.instructions },
    [...claudeDelivery(root, delivery, contracts), codexResponses(delivery, contracts)],
    codexDeliveryBindings(root, delivery),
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
