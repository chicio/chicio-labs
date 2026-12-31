import { z } from "zod";
import type { PluginAdapter } from "../../../domain/ports/plugin-adapter.ts";
import type { ReadDefinition } from "../../../application/ports/definition-reader.ts";
import { agentsOnly, bindings } from "../shared/plugin-config.ts";
import { codexManifest } from "./plugin-manifest.ts";
import { codexAgent } from "./agent-renderer.ts";

const config = z.union([agentsOnly, z.strictObject({ version: z.string().min(1), bindings })]);

export function codexPlugins(
    read: ReadDefinition,
    sharedBindings: ReadonlyMap<string, Record<string, string>>,
): PluginAdapter {
    return {
        configure(plugin, input) {
            const options = config.parse(input);
            return {
                directory: "ai-plugins/codex/" + plugin.name,
                agentDirectory: ".codex/agents",
                bindings: { ...options.bindings, ...sharedBindings.get(plugin.name) },
                skillCommand: (name) => "$" + name,
                agentName: (name) => name,
                manifest: "mode" in options ? undefined : codexManifest(plugin, options),
            };
        },
        renderAgent: (_, slots) => codexAgent(read, slots),
    };
}
