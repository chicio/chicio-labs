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
import { claudeAgent } from "./infrastructure/adapters/claude-code/agent-renderer.ts";
import { codexAgent } from "./infrastructure/adapters/codex/agent-renderer.ts";
import { codeGraphConfig } from "./infrastructure/adapters/codex/codegraph-config.ts";
import { definitions } from "./infrastructure/filesystem/definitions.ts";
import { renderAgents } from "./application/use-cases/render-agents.ts";

export function createAgentTooling(root: string) {
    const reader = guidanceReader(root);

    const outputs = planGuidance({
        reader,
        instructions: agentsMarkdown,
        rules: claudeRules,
        skills: [copySkills(".agents/skills"), copySkills(".claude/skills")],
    });

    const roles = definitions(root);
    const config = resolve(root, ".codex/config.toml");

    outputs.push(
        ...renderAgents(roles.agents, [claudeAgent(roles.read), codexAgent(roles.read)]),
        codeGraphConfig(
            readFileSync(resolve(root, ".mcp.json"), "utf8"),
            existsSync(config) ? readFileSync(config, "utf8") : "",
        ),
    );

    const store = artifactStore(root, [
        ".claude/rules",
        ".agents/skills",
        ".claude/skills",
        ".codex/agents",
        "claude-plugins/chicio-labs-sdlc/agents",
        "claude-plugins/website-content/agents",
    ]);

    return {
        check: () => checkGuidance(store, outputs),
        generate: () => generateGuidance(store, outputs),
    };
}
