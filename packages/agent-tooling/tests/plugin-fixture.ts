import { planPlugins } from "../src/application/use-cases/plan-plugins.ts";
import { claudePlugins } from "../src/infrastructure/adapters/claude-code/plugin.ts";
import { codexPlugins } from "../src/infrastructure/adapters/codex/plugin.ts";
import { pluginDefinitions } from "../src/infrastructure/filesystem/plugin-definition.ts";
import { definitions } from "../src/infrastructure/filesystem/definitions.ts";

export function plan(root: string) {
    const roles = definitions(root);
    return planPlugins(pluginDefinitions(root), roles.agents, {
        "claude-code": claudePlugins(roles.read),
        codex: codexPlugins(roles.read),
    });
}
