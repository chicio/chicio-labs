import { resolve } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { artifactStore } from "./infrastructure/filesystem/artifact-store.ts";
import { guidanceReader } from "./infrastructure/filesystem/guidance-reader.ts";
import { agentsMarkdown } from "./infrastructure/adapters/shared/agents-md-renderer.ts";
import { claudeRules } from "./infrastructure/adapters/claude-code/rule-distributor.ts";
import { checkGuidance } from "./application/use-cases/check-guidance.ts";
import { generateGuidance } from "./application/use-cases/generate-guidance.ts";
import { planGuidance } from "./application/use-cases/plan-guidance.ts";
import { copySkills } from "./infrastructure/adapters/shared/skill-distributor.ts";
import { codeGraphConfig } from "./infrastructure/adapters/codex/codegraph-config.ts";
import { definitions } from "./infrastructure/filesystem/definitions.ts";
import { planPlugins } from "./application/use-cases/plan-plugins.ts";
import { claudePlugins } from "./infrastructure/adapters/claude-code/plugin.ts";
import { codexPlugins } from "./infrastructure/adapters/codex/plugin.ts";
import { pluginDefinitions } from "./infrastructure/filesystem/plugin-definition.ts";
import type { Artifact } from "./domain/models/artifact.ts";

export function createAgentTooling(
    root: string,
    sharedAgentBindings: Readonly<Record<string, string>>,
    extraOutputs: readonly Artifact[],
    codexBindings: ReadonlyMap<string, Record<string, string>>,
) {
    const reader = guidanceReader(root);

    const outputs = planGuidance({
        reader,
        instructions: agentsMarkdown,
        rules: claudeRules,
        skills: [copySkills(".agents/skills"), copySkills(".claude/skills")],
    });

    const roles = definitions(root);
    const plugins = planPlugins(
        pluginDefinitions(root),
        roles.agents,
        {
            "claude-code": claudePlugins(roles.read),
            codex: codexPlugins(roles.read, codexBindings),
        },
        sharedAgentBindings,
    );
    const config = resolve(root, ".codex/config.toml");

    outputs.push(
        ...extraOutputs,
        ...plugins.outputs,
        codeGraphConfig(
            readFileSync(resolve(root, ".mcp.json"), "utf8"),
            existsSync(config) ? readFileSync(config, "utf8") : "",
        ),
    );

    const store = artifactStore(root, [...plugins.owned, ".claude/rules", ".agents/skills", ".claude/skills"]);

    return {
        check: () => checkGuidance(store, outputs),
        generate: () => generateGuidance(store, outputs),
    };
}
