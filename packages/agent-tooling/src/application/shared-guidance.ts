import type { Rule } from "../domain/shared-guidance.ts";

export type Artifact = { path: string; content: string } | { path: string; target: string };
export type SkillDistributor = (skills: readonly string[]) => Artifact[];
export type RuleRenderer = (rules: readonly Rule[]) => Artifact[];
export type TemplateReader = (name: string) => string;
export type GuidanceProvider = { renderRules?: RuleRenderer; distributeSkills?: SkillDistributor };

export function composeArtifacts(groups: readonly Artifact[][]): Artifact[] {
    const outputs = new Map<string, Artifact>();
    for (const artifact of groups.flat()) {
        const previous = outputs.get(artifact.path);
        if (previous && !("target" in previous && "target" in artifact && previous.target === artifact.target)) {
            throw new Error(`Conflicting outputs for ${artifact.path}`);
        }
        outputs.set(artifact.path, artifact);
    }
    return [...outputs.values()];
}

export function sharedArtifacts(
    providers: readonly GuidanceProvider[],
    rules: readonly Rule[],
    skills: readonly string[],
): Artifact[] {
    const distributors = new Set(providers.map((p) => p.distributeSkills));
    return composeArtifacts([
        ...providers.map((p) => p.renderRules?.(rules) ?? []),
        ...Array.from(distributors, (distribute) => distribute?.(skills) ?? []),
    ]);
}
