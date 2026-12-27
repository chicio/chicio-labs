import { parse } from "yaml";
import { bindInstructions } from "../../../domain/models/agent.ts";
import type { AgentRenderer } from "../../../domain/ports/agent-renderer.ts";
import type { ReadDefinition } from "../../../application/ports/definition-reader.ts";

export function claudeAgent(read: ReadDefinition): AgentRenderer {
    return (agent) => {
        const { name, instructions } = agent;
        const header = read(name, "claude.frontmatter.yaml");
        if (parse(header).name !== name) {
            throw new Error("Claude role name differs from " + name);
        }
        const plugin = name === "writer" ? "website-content" : "chicio-labs-sdlc";
        const bindings: Record<string, string> = {
            pipeline: "chicio-labs-sdlc:sdlc",
            rules: ".claude/rules",
            sdlc: "chicio-labs-sdlc:",
            "write-post": "/website-content:write-post",
        };
        for (const [, key] of instructions.matchAll(/\{\{runtime:([a-z-]+)\}\}/g)) {
            bindings["runtime:" + key] = read(name, "claude." + key + ".md");
        }
        return {
            path: `ai-plugins/claude-code/${plugin}/agents/${name}.md`,
            content: "---\n" + header + "---\n" + bindInstructions(agent, bindings),
        };
    };
}
