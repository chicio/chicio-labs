import { readDeliveryPolicies } from "../../src/generation/infrastructure/filesystem/delivery-policies.ts";
import {
    mutationCommand,
    checkBindings,
} from "../../src/generation/infrastructure/adapters/shared/delivery-policies.ts";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { codexDeliveryBindings } from "../../src/generation/infrastructure/adapters/codex/delivery.ts";
import { readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";
import { candidateResponse } from "../../src/integration/candidate-response.ts";
import { planPlugins } from "../../src/generation/application/use-cases/plan-plugins.ts";
import { claudePlugins } from "../../src/generation/infrastructure/adapters/claude-code/plugin.ts";
import { codexPlugins } from "../../src/generation/infrastructure/adapters/codex/plugin.ts";
import { pluginDefinitions } from "../../src/generation/infrastructure/filesystem/plugin-definition.ts";
import { definitions } from "../../src/generation/infrastructure/filesystem/definitions.ts";

export function plan(root: string) {
    const roles = definitions(root);
    const base = join(root, "packages/agent-tooling");
    const delivery = existsSync(join(base, "sdlc/configuration.json")) ? readDelivery(root, base) : undefined;
    return planPlugins(
        pluginDefinitions(root),
        roles.agents,
        {
            "claude-code": claudePlugins(roles.read),
            codex: codexPlugins(
                roles.read,
                delivery
                    ? codexDeliveryBindings(readDeliveryPolicies(join(base, "sdlc/policies")), delivery)
                    : new Map(),
            ),
        },
        {
            ...(delivery ? { ...checkBindings(delivery), mutationCommand: mutationCommand(delivery) } : {}),
            candidateResponse: candidateResponse.instructions,
        },
    );
}
