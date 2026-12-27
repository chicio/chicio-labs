import type { Artifact } from "../models/artifact.ts";
import type { Rule } from "../models/rule.ts";

export type InstructionRenderer = (template: string, rules: readonly Rule[]) => Artifact;
