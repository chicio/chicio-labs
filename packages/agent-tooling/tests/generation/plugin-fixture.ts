import { existsSync } from "node:fs";
import { join } from "node:path";
import { codexDeliveryBindings } from "../../src/generation/infrastructure/adapters/codex/delivery.ts";
import { checkBindings } from "../../src/generation/infrastructure/filesystem/delivery-policies.ts";
import { readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";
import { candidateResponse } from "../../src/integration/candidate-response.ts";
import { planPlugins } from "../../src/generation/application/use-cases/plan-plugins.ts";
import { claudePlugins } from "../../src/generation/infrastructure/adapters/claude-code/plugin.ts";
import { codexPlugins } from "../../src/generation/infrastructure/adapters/codex/plugin.ts";
import { pluginDefinitions } from "../../src/generation/infrastructure/filesystem/plugin-definition.ts";
import { definitions } from "../../src/generation/infrastructure/filesystem/definitions.ts";

export function plan(root: string) {
    const roles = definitions(root);
    const delivery = existsSync(join(root, "packages/agent-tooling/sdlc/configuration.json"))
        ? readDelivery(root)
        : undefined;
    return planPlugins(
        pluginDefinitions(root),
        roles.agents,
        {
            "claude-code": claudePlugins(roles.read),
            codex: codexPlugins(roles.read, delivery ? codexDeliveryBindings(root, delivery) : new Map()),
        },
        { ...(delivery ? checkBindings(delivery) : {}), candidateResponse: candidateResponse.instructions },
    );
}
