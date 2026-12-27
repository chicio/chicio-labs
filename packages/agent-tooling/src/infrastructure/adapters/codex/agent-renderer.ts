import { stringify } from "smol-toml";
import { bindInstructions } from "../../../domain/models/agent.ts";
import type { AgentRenderer } from "../../../domain/ports/agent-renderer.ts";
import type { ReadDefinition } from "../../../application/ports/definition-reader.ts";

export function codexAgent(read: ReadDefinition): AgentRenderer {
    return (agent) => {
        const { name } = agent;
        const { description, fragments } = JSON.parse(read(name, "codex.json"));
        const bindings: Record<string, string> = {
            pipeline: "Chicio Labs SDLC",
            rules: "packages/agent-tooling/rules",
            sdlc: "",
            "write-post": "$write-post",
        };
        for (const key of Object.keys(fragments)) {
            bindings["runtime:" + key] = fragments[key];
        }
        const body = bindInstructions(agent, bindings);
        const preamble =
            "Work only on the assigned task. Use available tools under the inherited permissions. Return decisions to the caller. Never modify Claude memory. Do not push, publish or open a PR without explicit user authorization.\n";
        return {
            path: `.codex/agents/${name}.toml`,
            content: stringify({ name, description, developer_instructions: preamble + body }).trimEnd() + "\n",
        };
    };
}
