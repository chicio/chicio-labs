import type { Agent } from "../domain/agent.ts";
import type { Artifact } from "./shared-guidance.ts";
export type AgentRenderer = (agent: Agent) => Artifact;
export function renderAgents(agents: Agent[], renderers: AgentRenderer[]) {
    return agents.flatMap((agent) => renderers.map((render) => render(agent)));
}
