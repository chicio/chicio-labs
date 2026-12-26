import { claudeRule, codexSkill, type Rule } from "../domain/shared-guidance.ts";

export type Artifact = { path: string; content: string } | { path: string; target: string };

export interface GuidanceSource {
    rules: Rule[];
    skills: Array<{ name: string; body: string; resources: string[] }>;
}

export function sharedArtifacts({ rules, skills }: GuidanceSource): Artifact[] {
    const outputs: Artifact[] = rules.map((rule) => ({
        path: `.claude/rules/${rule.name}`,
        content: claudeRule(rule),
    }));
    for (const { name, body, resources } of skills) {
        const path = `.agents/skills/${name}`;
        const target = `../../.claude/skills/${name}`;
        const adapted = codexSkill(name, body);
        if (adapted === undefined) {
            outputs.push({ path, target });
        } else {
            outputs.push({ path: path + "/SKILL.md", content: adapted });
            for (const resource of resources) {
                outputs.push({ path: path + "/" + resource, target: `../${target}/${resource}` });
            }
        }
    }
    return outputs;
}
