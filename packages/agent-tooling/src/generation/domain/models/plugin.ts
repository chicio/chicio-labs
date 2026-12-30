import type { Artifact } from "./artifact.ts";
import type { Skill } from "./skill.ts";

export interface Plugin {
    name: string;
    description: string;
}

export interface PluginDefinition {
    identity: Plugin;
    agents: string[];
    skills: Skill[];
    targets: Record<string, unknown>;
}

export interface PluginTarget {
    directory: string;
    agentDirectory: string;
    bindings: Record<string, string>;
    skillCommand: (name: string) => string;
    agentName: (name: string) => string;
    manifest?: Artifact;
}
