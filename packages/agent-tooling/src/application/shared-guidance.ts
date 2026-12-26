import { claudeRule, type Rule } from "../domain/shared-guidance.ts";

export type Artifact = { path: string; content: string } | { path: string; target: string };

export const externalSkillsRoot = "packages/agent-tooling/skills/external";

export interface GuidanceSource {
    rules: Rule[];
    skills: string[];
}

export function sharedArtifacts({ rules, skills }: GuidanceSource): Artifact[] {
    const outputs: Artifact[] = rules.map((rule) => ({
        path: `.claude/rules/${rule.name}`,
        content: claudeRule(rule),
    }));
    for (const name of skills) {
        const target = `../../${externalSkillsRoot}/.agents/skills/${name}`;
        for (const client of [".agents", ".claude"]) {
            outputs.push({ path: `${client}/skills/${name}`, target });
        }
    }
    return outputs;
}
