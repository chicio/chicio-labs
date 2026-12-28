import type { Plugin } from "../../../domain/models/plugin.ts";
import type { Artifact } from "../../../domain/models/artifact.ts";

export function claudeManifest(plugin: Plugin, { author }: { author: { name: string; url: string } }): Artifact {
    return {
        path: `ai-plugins/claude-code/${plugin.name}/.claude-plugin/plugin.json`,
        content: JSON.stringify({ ...plugin, author }, null, 2) + "\n",
    };
}
