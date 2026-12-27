import type { Agent } from "../../domain/models/agent.ts";
import type { AgentRenderer } from "../../domain/ports/agent-renderer.ts";

export function renderAgents(agents: readonly Agent[], renderers: readonly AgentRenderer[]) {
    return agents.flatMap((agent) => renderers.map((render) => render(agent)));
}
