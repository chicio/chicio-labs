import type { Rule } from "../../domain/models/rule.ts";
import type { Skill } from "../../domain/models/skill.ts";

export interface GuidanceReader {
    template(): string;
    nativeRules(): Rule[];
    sharedRules(): Rule[];
    skills(): Skill[];
}
