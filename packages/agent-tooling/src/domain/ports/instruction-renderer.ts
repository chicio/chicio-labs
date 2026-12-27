import type { Artifact } from "../models/artifact.ts";

export type InstructionRenderer = (template: string) => Artifact;
