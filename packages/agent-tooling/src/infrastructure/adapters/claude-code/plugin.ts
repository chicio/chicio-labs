import { z } from "zod";
import type { PluginAdapter } from "../../../domain/ports/plugin-adapter.ts";
import type { ReadDefinition } from "../../../application/ports/definition-reader.ts";
import { agentsOnly, bindings } from "../shared/plugin-config.ts";
import { claudeManifest } from "./plugin-manifest.ts";
import { claudeAgent } from "./agent-renderer.ts";

const config = z.union([
    agentsOnly,
    z.strictObject({ author: z.strictObject({ name: z.string().min(1), url: z.url() }), bindings }),
]);

export function claudePlugins(read: ReadDefinition): PluginAdapter {
    return {
        configure(plugin, input) {
            const options = config.parse(input);
            const directory = "ai-plugins/claude-code/" + plugin.name;
            return {
                directory,
                agentDirectory: directory + "/agents",
                bindings: options.bindings,
                skillCommand: (name) => "/" + plugin.name + ":" + name,
                agentName: (name) => plugin.name + ":" + name,
                manifest: "mode" in options ? undefined : claudeManifest(plugin, options),
            };
        },
        renderAgent: (plugin, slots) => claudeAgent(read, plugin, slots),
    };
}
