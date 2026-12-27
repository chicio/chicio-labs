import type { Rule } from "../../domain/models/rule.ts";

export interface GuidanceReader {
    template(): string;
    nativeRules(): Rule[];
    sharedRules(): Rule[];
}
