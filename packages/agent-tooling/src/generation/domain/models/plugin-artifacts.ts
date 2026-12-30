import type { Artifact } from "./artifact.ts";
import type { PluginDefinition, PluginTarget } from "./plugin.ts";

export function renderTemplate(template: string, bindings: Record<string, string>) {
    return template.replace(/\{\{([^{}]*)\}\}/g, (_, key: string) => {
        if (!Object.hasOwn(bindings, key)) {
            throw new Error("Unknown plugin slot " + key);
        }
        return bindings[key];
    });
}

export function pluginBindings({ identity, agents, skills }: PluginDefinition, target: PluginTarget) {
    const bindings: Record<string, string> = { ...target.bindings, pluginName: identity.name };
    for (const name of agents) {
        bindings["agent:" + name] = target.agentName(name);
    }
    for (const skill of skills) {
        bindings["skill:" + skill.name] = target.skillCommand(skill.name);
    }
    return bindings;
}

export function pluginArtifacts(
    { identity, agents, skills }: PluginDefinition,
    target: PluginTarget,
    bindings: Record<string, string>,
) {
    const outputs: Artifact[] = [];
    if (!target.manifest) {
        if (!agents.length) {
            throw new Error("No roles for " + identity.name);
        }
        if (skills.length) {
            throw new Error("Unexpected skills in agents-only plugin " + identity.name);
        }
        return { outputs, owned: [] };
    }
    if (!identity.description.trim() || !skills.length) {
        throw new Error("Expected description and skills for " + identity.name);
    }
    outputs.push(target.manifest);
    const directory = target.directory + "/skills";

    for (const skill of skills) {
        const skillDirectory = directory + "/" + skill.name;
        for (const file of skill.files) {
            const path = skillDirectory + "/" + file.path;
            if (file.path === "SKILL.md") {
                const content = renderTemplate(new TextDecoder().decode(file.content), { ...bindings, skillDirectory });
                outputs.push({ path, content });
            } else {
                outputs.push({ ...file, path });
            }
        }
    }

    return { outputs, owned: [directory] };
}
