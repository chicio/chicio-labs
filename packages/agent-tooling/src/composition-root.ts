import { resolve } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { artifactStore } from "./infrastructure/filesystem/artifact-store.ts";
import { guidanceReader, skillFiles } from "./infrastructure/filesystem/guidance-reader.ts";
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
import { claudeWebsite } from "./infrastructure/adapters/claude-code/website-content.ts";
import { codexWebsite } from "./infrastructure/adapters/codex/website-content.ts";
import { names } from "./domain/ports/website-renderer.ts";
import { websiteContent } from "./application/use-cases/website-content.ts";
import { pluginDefinition } from "./infrastructure/filesystem/plugin-definition.ts";
import { claudeManifest } from "./infrastructure/adapters/claude-code/plugin-manifest.ts";
import { codexManifest } from "./infrastructure/adapters/codex/plugin-manifest.ts";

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

    const website = pluginDefinition(root, "website-content");

    outputs.push(claudeManifest(website.plugin, website.claude), codexManifest(website.plugin, website.codex));

    const websiteSource = resolve(root, "packages/agent-tooling/skills/custom/website-content");
    const photoResources = skillFiles(resolve(websiteSource, "../resources"), "resources");

    const resources = names.map((name) => ({
        name,
        files: [
            ...skillFiles(resolve(websiteSource, name), name).filter((file) => file.path !== "SKILL.md"),
            ...(["write-new-videogame", "write-new-console"].includes(name) ? photoResources : []),
        ],
    }));
    const websiteDestinations = [
        "ai-plugins/claude-code/website-content/skills",
        "ai-plugins/codex/website-content/skills",
    ];

    outputs.push(
        ...websiteDestinations.flatMap((destination) => copySkills(destination)(resources)),
        ...websiteContent(
            (name) => readFileSync(resolve(websiteSource, name, "SKILL.md"), "utf8"),
            [claudeWebsite, codexWebsite],
        ),
    );

    const store = artifactStore(root, [
        ...websiteDestinations,
        ".claude/rules",
        ".agents/skills",
        ".claude/skills",
        ".codex/agents",
        "ai-plugins/claude-code/chicio-labs-sdlc/agents",
        "ai-plugins/claude-code/website-content/agents",
    ]);

    return {
        check: () => checkGuidance(store, outputs),
        generate: () => generateGuidance(store, outputs),
    };
}
