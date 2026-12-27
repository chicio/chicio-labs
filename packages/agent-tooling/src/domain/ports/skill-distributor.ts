import type { Skill } from "../models/skill.ts";
import type { Artifact } from "../models/artifact.ts";

export type SkillDistributor = (skills: readonly Skill[]) => Artifact[];
