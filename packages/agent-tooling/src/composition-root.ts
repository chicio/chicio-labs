import { artifactStore } from "./infrastructure/filesystem/artifact-store.ts";
import { guidanceReader } from "./infrastructure/filesystem/guidance-reader.ts";
import { agentsMarkdown } from "./infrastructure/adapters/shared/agents-md-renderer.ts";
import { claudeRules } from "./infrastructure/adapters/claude-code/rule-distributor.ts";
import { checkGuidance } from "./application/use-cases/check-guidance.ts";
import { generateGuidance } from "./application/use-cases/generate-guidance.ts";
import { planGuidance } from "./application/use-cases/plan-guidance.ts";
import { copySkills } from "./infrastructure/adapters/shared/skill-distributor.ts";

export function createAgentTooling(root: string) {
    const reader = guidanceReader(root);

    const outputs = planGuidance({
        reader,
        instructions: agentsMarkdown,
        rules: claudeRules,
        skills: [copySkills(".agents/skills"), copySkills(".claude/skills")],
    });

    const store = artifactStore(root, [".claude/rules", ".agents/skills", ".claude/skills"]);

    return {
        check: () => checkGuidance(store, outputs),
        generate: () => generateGuidance(store, outputs),
    };
}
