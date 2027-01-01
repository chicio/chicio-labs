import { candidateResponse } from "../../src/integration/candidate-response.ts";
import { planPlugins } from "../../src/generation/application/use-cases/plan-plugins.ts";
import { claudePlugins } from "../../src/generation/infrastructure/adapters/claude-code/plugin.ts";
import { codexPlugins } from "../../src/generation/infrastructure/adapters/codex/plugin.ts";
import { pluginDefinitions } from "../../src/generation/infrastructure/filesystem/plugin-definition.ts";
import { definitions } from "../../src/generation/infrastructure/filesystem/definitions.ts";

export function plan(root: string) {
    const roles = definitions(root);
    return planPlugins(
        pluginDefinitions(root),
        roles.agents,
        {
            "claude-code": claudePlugins(roles.read),
            codex: codexPlugins(roles.read),
        },
        { mutationCommand: "npm run test:mutation", candidateResponse: candidateResponse.instructions },
    );
}
