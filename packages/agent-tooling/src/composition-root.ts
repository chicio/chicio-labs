import { resolve } from "node:path";
import { artifactStore } from "./infrastructure/filesystem/artifact-store.ts";
import { guidanceReader } from "./infrastructure/filesystem/guidance-reader.ts";
import { agentsMarkdown } from "./infrastructure/adapters/shared/agents-md-renderer.ts";
import { claudeRules } from "./infrastructure/adapters/claude-code/rule-distributor.ts";
import { checkGuidance } from "./application/use-cases/check-guidance.ts";
import { generateGuidance } from "./application/use-cases/generate-guidance.ts";
import { planGuidance } from "./application/use-cases/plan-guidance.ts";

const root = resolve(import.meta.dirname, "../../..");
const reader = guidanceReader(root);

const outputs = planGuidance({ reader, instructions: agentsMarkdown, rules: claudeRules });

const store = artifactStore(root, [".claude/rules"]);

const check = process.argv[2] === "--check";

if (process.argv.length !== (check ? 3 : 2)) {
    throw new Error("Expected no arguments or --check");
}

if (check) {
    const changes = checkGuidance(store, outputs);
    if (changes.length) {
        console.error("Run npm run agents:generate to update " + changes.map((file) => file.path).join(", "));
        process.exitCode = 1;
    }
} else {
    generateGuidance(store, outputs);
}
