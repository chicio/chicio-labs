import type { Rule } from "../models/rule.ts";
import type { Artifact } from "../models/artifact.ts";

export type RuleDistributor = (rules: readonly Rule[]) => Artifact[];
