import { resolve } from "node:path";
import { sharedArtifacts } from "./application/shared-guidance.ts";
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
const outputs = sharedArtifacts(
    [
        { renderRules: universalRules(read), distributeSkills: skillLinks(source, ".agents/skills") },
        { renderRules: claudeRules(read), distributeSkills: skillLinks(source, ".claude/skills") },
    ],
    readRules(root),
    readExternalSkills(root),
);
const check = process.argv[2] === "--check";
if (!check && process.argv.length !== 2) {
    throw new Error("Expected no arguments or --check");
}
const changed = syncArtifacts(root, outputs, check);
if (check && changed.length) {
    console.error(`Run npm run agents:generate to update ${changed.join(", ")}`);
    process.exitCode = 1;
}
