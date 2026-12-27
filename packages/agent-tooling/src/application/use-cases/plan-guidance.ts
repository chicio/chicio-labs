import type { GuidanceReader } from "../ports/guidance-reader.ts";
import type { RuleDistributor } from "../../domain/ports/rule-distributor.ts";
import type { InstructionRenderer } from "../../domain/ports/instruction-renderer.ts";

export function planGuidance(cap: {
    reader: GuidanceReader;
    instructions: InstructionRenderer;
    rules: RuleDistributor;
}) {
    return [cap.instructions(cap.reader.template()), ...cap.rules(cap.reader.nativeRules())];
}
