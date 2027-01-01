import { renderTemplate } from "../../../domain/models/plugin-artifacts.ts";
import { parse } from "yaml";
import { bindInstructions } from "../../../domain/models/agent.ts";
import type { AgentRenderer } from "../../../domain/ports/agent-renderer.ts";
import type { ReadDefinition } from "../../../application/ports/definition-reader.ts";

export function claudeAgent(read: ReadDefinition, plugin: string, slots: Record<string, string>): AgentRenderer {
    return (agent) => {
        const { name, instructions } = agent;
        const header = renderTemplate(read(name, "claude.frontmatter.yaml"), slots);
        if (parse(header).name !== name) {
            throw new Error("Claude role name differs from " + name);
        }
        const bindings: Record<string, string> = { ...slots, rules: ".claude/rules" };
        for (const [, key] of instructions.matchAll(/\{\{runtime:([a-z-]+)\}\}/g)) {
            bindings["runtime:" + key] = read(name, "claude." + key + ".md");
        }
        return {
            path: `ai-plugins/claude-code/${plugin}/agents/${name}.md`,
            content: "---\n" + header + "---\n" + bindInstructions(agent, bindings),
        };
    };
}
