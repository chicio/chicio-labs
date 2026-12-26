import { websiteContent } from "./application/website-content.ts";
import { claudeWebsite, codexWebsite } from "./providers/website-content.ts";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { definitions } from "./infrastructure/definitions.ts";
import { renderAgents } from "./application/agents.ts";
import { claudeAgent, codexAgent, codeGraphConfig } from "./providers/agent-renderers.ts";
import { composeArtifacts, sharedArtifacts } from "./application/shared-guidance.ts";
import { skillLinks } from "./providers/skill-links.ts";
import {
    externalSkillsRoot,
    readExternalSkills,
    readRules,
    templates,
    syncArtifacts,
} from "./infrastructure/shared-guidance-files.ts";
import { claudeRules } from "./providers/claude-code.ts";
import { universalRules } from "./providers/universal.ts";

const root = resolve(import.meta.dirname, "../../..");
const read = templates(root);
const source = externalSkillsRoot + "/.agents/skills";
const guidance = sharedArtifacts(
    [
        { renderRules: universalRules(read), distributeSkills: skillLinks(source, ".agents/skills") },
        { renderRules: claudeRules(read), distributeSkills: skillLinks(source, ".claude/skills") },
    ],
    readRules(root),
    readExternalSkills(root),
);
const roles = definitions(root);
const config = resolve(root, ".codex/config.toml");
const outputs = composeArtifacts([
    guidance,
    websiteContent(
        (name) =>
            readFileSync(
                resolve(root, "packages/agent-tooling/skills/custom/website-content", name, "SKILL.md"),
                "utf8",
            ),
        [claudeWebsite, codexWebsite],
    ),
    renderAgents(roles.agents, [claudeAgent(roles.read), codexAgent(roles.read)]),
    [
        codeGraphConfig(
            readFileSync(resolve(root, ".mcp.json"), "utf8"),
            existsSync(config) ? readFileSync(config, "utf8") : "",
        ),
    ],
]);
const check = process.argv[2] === "--check";
if (!check && process.argv.length !== 2) {
    throw new Error("Expected no arguments or --check");
}
const changed = syncArtifacts(root, outputs, check);
if (check && changed.length) {
    console.error(`Run npm run agents:generate to update ${changed.join(", ")}`);
    process.exitCode = 1;
}
