import { parse as parseToml, stringify } from "smol-toml";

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
