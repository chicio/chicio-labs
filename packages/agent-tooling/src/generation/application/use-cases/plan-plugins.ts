import type { Agent } from "../../domain/models/agent.ts";
import type { Artifact } from "../../domain/models/artifact.ts";
import type { PluginDefinition } from "../../domain/models/plugin.ts";
import type { PluginAdapter } from "../../domain/ports/plugin-adapter.ts";
import { pluginArtifacts, pluginBindings } from "../../domain/models/plugin-artifacts.ts";

export function planPlugins(
    plugins: readonly PluginDefinition[],
    agents: readonly Agent[],
    adapters: Record<string, PluginAdapter>,
    sharedAgentBindings: Readonly<Record<string, string>>,
) {
    const remaining = new Map(agents.map((agent) => [agent.name, agent]));
    const outputs: Artifact[] = [];
    const owned = new Set<string>();

    for (const plugin of plugins) {
        const { identity, targets, agents: names } = plugin;
        const roles = names.map((name) => {
            const role = remaining.get(name);
            if (!role) {
                throw new Error("Missing or repeated agent " + name);
            }
            remaining.delete(name);
            return role;
        });

        for (const [client, config] of Object.entries(targets)) {
            if (!Object.hasOwn(adapters, client)) {
                throw new Error("Unsupported harness " + client);
            }
            const adapter = adapters[client];
            const target = adapter.configure(identity, config);
            const selected = {
                ...plugin,
                skills: plugin.skills.filter((skill) => !skill.targets || skill.targets.includes(client)),
            };
            const bindings = pluginBindings(selected, target);
            const render = adapter.renderAgent(identity.name, { ...bindings, ...sharedAgentBindings });
            owned.add(target.agentDirectory);
            outputs.push(...roles.map(render));
            const artifacts = pluginArtifacts(selected, target, bindings);
            outputs.push(...artifacts.outputs);
            for (const directory of artifacts.owned) {
                owned.add(directory);
            }
        }
    }
    if (remaining.size) {
        throw new Error("Unassigned agents: " + [...remaining.keys()].join(", "));
    }
    return { outputs, owned: [...owned] };
}
