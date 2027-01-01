import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { PluginDefinition } from "../../domain/models/plugin.ts";
import { metadata, skillFiles } from "./guidance-reader.ts";

const slug = z.string().regex(/^[a-z][a-z0-9-]*$/);
const definition = z.strictObject({
    name: slug,
    description: z.string().default(""),
    agents: z.array(slug),
    skills: z.record(
        slug,
        z.strictObject({
            targets: z.array(slug).min(1).optional(),
            resources: z.array(z.string().regex(/^[\w-]+(?:\.[\w-]+)*$/)).default([]),
        }),
    ),
});

function directories(path: string) {
    return existsSync(path)
        ? readdirSync(path, { withFileTypes: true })
              .filter((entry) => entry.isDirectory())
              .map((entry) => slug.parse(entry.name))
              .sort()
        : [];
}

function read(path: string): unknown {
    return JSON.parse(readFileSync(path, "utf8"));
}

export function pluginDefinitions(root: string): PluginDefinition[] {
    const base = join(root, "packages/agent-tooling");
    const plugins = join(base, "plugins");
    const custom = join(base, "skills/custom");
    const resources = join(custom, "resources");
    const shared = new Map(
        (existsSync(resources) ? skillFiles(resources, "resources") : []).map((file) => [file.path, file]),
    );
    const groups = new Set(directories(custom).filter((name) => name !== "resources"));

    const result = directories(plugins).map((name) => {
        const folder = join(plugins, name);
        const source = definition.parse(read(join(folder, "plugin.json")));
        if (source.name !== name) {
            throw new Error("Plugin name differs from " + name);
        }
        const configs = readdirSync(folder)
            .filter((file) => file.endsWith(".json") && file !== "plugin.json")
            .sort();
        if (!configs.length) {
            throw new Error("Missing harness configuration for " + name);
        }
        const targets = Object.fromEntries(
            configs.map((file) => [slug.parse(file.slice(0, -5)), read(join(folder, file))]),
        );
        groups.delete(name);
        const unassigned = new Set(directories(join(custom, name)));
        const skills = Object.entries(source.skills).map(([skill, options]) => {
            if (!unassigned.delete(skill)) {
                throw new Error("Missing skill " + skill);
            }
            const files = skillFiles(join(custom, name, skill), skill);
            const template = files.find((file) => file.path === "SKILL.md");
            if (!template) {
                throw new Error("Missing SKILL.md for " + skill);
            }
            if (metadata(new TextDecoder().decode(template.content))?.name !== skill) {
                throw new Error("Skill name differs from " + skill);
            }
            for (const path of options.resources) {
                const resource = shared.get(path);
                if (!resource) {
                    throw new Error("Missing resource " + path);
                }
                if (files.some((file) => file.path === path)) {
                    throw new Error("Conflicting resource " + path);
                }
                files.push(resource);
            }
            for (const client of options.targets ?? []) {
                if (!Object.hasOwn(targets, client)) {
                    throw new Error("Unknown skill target " + client);
                }
            }
            return { name: skill, files, targets: options.targets };
        });
        if (unassigned.size) {
            throw new Error("Unregistered skills: " + [...unassigned].join(", "));
        }
        return { identity: { name, description: source.description }, agents: source.agents, skills, targets };
    });
    if (groups.size) {
        throw new Error("Unregistered plugin sources: " + [...groups].join(", "));
    }
    return result;
}
