import { parse } from "yaml";
import { parse as parseToml, stringify } from "smol-toml";
import { bindInstructions } from "../domain/agent.ts";
import type { AgentRenderer } from "../application/agents.ts";

type ReadDefinition = (name: string, file: string) => string;
export function claudeAgent(read: ReadDefinition): AgentRenderer {
    return (agent) => {
        const { name, instructions } = agent;
        const header = read(name, "claude.frontmatter.yaml");
        if (parse(header).name !== name) {
            throw new Error("Claude role name differs from " + name);
        }
        const plugin = name === "writer" ? "website-content" : "chicio-labs-sdlc";
        const bindings: Record<string, string> = {
            instructions: "CLAUDE.md",
            rules: ".claude/rules",
            sdlc: "chicio-labs-sdlc:",
            "write-post": "/website-content:write-post",
        };
        for (const [, key] of instructions.matchAll(/\{\{runtime:([a-z-]+)\}\}/g)) {
            bindings["runtime:" + key] = read(name, "claude." + key + ".md");
        }
        return {
            path: `claude-plugins/${plugin}/agents/${name}.md`,
            content: "---\n" + header + "---\n" + bindInstructions(agent, bindings),
        };
    };
}

export function codexAgent(read: ReadDefinition): AgentRenderer {
    return (agent) => {
        const { name } = agent;
        const { description, fragments } = JSON.parse(read(name, "codex.json"));
        const bindings: Record<string, string> = {
            instructions: "AGENTS.md",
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

export function codeGraphConfig(source: string, existing = "") {
    const { command, args } = JSON.parse(source).mcpServers.codegraph;
    if (typeof command !== "string" || !Array.isArray(args)) {
        throw new Error("Invalid CodeGraph configuration");
    }
    const section = stringify({ mcp_servers: { codegraph: { command, args } } }).trimEnd();
    const start = "# BEGIN generated CodeGraph";
    const end = "# END generated CodeGraph";
    const block = [start, section, end].join("\n");
    if (existing.split(start).length !== existing.split(end).length || existing.split(start).length > 2) {
        throw new Error("Invalid CodeGraph markers");
    }
    const content = existing.includes(start)
        ? existing.replace(/# BEGIN generated CodeGraph[\s\S]*?# END generated CodeGraph/, () => block)
        : (existing.trimEnd() ? existing.trimEnd() + "\n\n" : "") + block + "\n";
    parseToml(content);
    return { path: ".codex/config.toml", content };
}
