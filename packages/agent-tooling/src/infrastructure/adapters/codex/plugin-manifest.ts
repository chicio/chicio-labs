import type { Plugin } from "../../../domain/models/plugin.ts";
import type { Artifact } from "../../../domain/models/artifact.ts";

export function codexManifest(plugin: Plugin, { version }: { version: string }): Artifact {
    const manifest = {
        $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        ...plugin,
        version,
        skills: "./skills/",
    };

    return {
        path: `ai-plugins/codex/${plugin.name}/plugin.json`,
        content: JSON.stringify(manifest, null, 2) + "\n",
    };
}
