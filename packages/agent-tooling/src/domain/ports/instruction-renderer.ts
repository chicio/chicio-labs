import type { Artifact } from "../models/artifact.ts";
export type InstructionRenderer = (template: string, rules: readonly Rule[]) => Artifact;
import type { Rule } from "../models/rule.ts";
