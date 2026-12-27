import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "../../domain/models/plugin.ts";

export function pluginDefinition(root: string, name: string) {
    const read = (file: string) =>
        JSON.parse(readFileSync(join(root, "packages/agent-tooling/plugins", name, file + ".json"), "utf8"));
    const common = read("plugin");
    const { author } = read("claude-code");
    const { version } = read("codex");
    if (
        common.name !== name ||
        typeof common.description !== "string" ||
        !common.description.trim() ||
        typeof author?.name !== "string" ||
        typeof author?.url !== "string" ||
        typeof version !== "string" ||
        !version.trim()
    ) {
        throw new Error("Invalid plugin definition for " + name);
    }

    const plugin: Plugin = { name, description: common.description };

    return { plugin, claude: { author }, codex: { version } };
}
