import type { GuidanceReader } from "../ports/guidance-reader.ts";
import type { RuleDistributor } from "../../domain/ports/rule-distributor.ts";
import type { InstructionRenderer } from "../../domain/ports/instruction-renderer.ts";
import type { SkillDistributor } from "../../domain/ports/skill-distributor.ts";

export function planGuidance(cap: {
    reader: GuidanceReader;
    instructions: InstructionRenderer;
    rules: RuleDistributor;
    skills: readonly SkillDistributor[];
}) {
    const shared = cap.reader.sharedRules();
    const skills = cap.reader.skills();

    return [
        cap.instructions(cap.reader.template(), shared),
        ...cap.rules([...shared, ...cap.reader.nativeRules()]),
        ...cap.skills.flatMap((distribute) => distribute(skills)),
    ];
}
