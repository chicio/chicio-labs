import type { Agent } from "../models/agent.ts";
import type { Artifact } from "../models/artifact.ts";

export type AgentRenderer = (agent: Agent) => Artifact & { content: string };
