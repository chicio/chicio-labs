import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../../../..");

const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));

for (const [client, catalog, manifest] of [
    ["claude-code", ".claude-plugin/marketplace.json", ".claude-plugin/plugin.json"],
    ["codex", ".agents/plugins/marketplace.json", "plugin.json"],
] as const) {
    test(client + " marketplace lists each plugin once at its actual local path", () => {
        const marketplace = read(catalog);
        assert.equal(marketplace.name, "chicio-labs");
        const directory = "ai-plugins/" + client;
        const installed = readdirSync(join(root, directory)).filter((name) =>
            existsSync(join(root, directory, name, manifest)),
        );
        const registered = new Set<string>();

        for (const { name, source } of marketplace.plugins) {
            const path = directory + "/" + name;
            assert.ok(!registered.has(name), "Duplicate plugin " + name);
            registered.add(name);
            if (client === "codex") {
                assert.equal(source.source, "local");
            }
            assert.equal(client === "codex" ? source.path : source, "./" + path);
            const metadata = read(path + "/" + manifest);
            assert.equal(metadata.name, name);
            assert.ok(metadata.description?.trim());
        }

        assert.deepEqual([...registered].sort(), installed.sort());
        assert.ok(registered.has("website-content"));
    });
}

test("Claude keeps the native SDLC workflow and both public mods", () => {
    const catalog = read(".claude-plugin/marketplace.json");
    for (const name of ["glossary-browser", "image-peek", "chicio-labs-sdlc"]) {
        assert.ok(catalog.plugins.some((entry: { name: string }) => entry.name === name));
    }
    const dir = join(root, "ai-plugins/claude-code/chicio-labs-sdlc");
    assert.ok(existsSync(join(dir, "workflows/workflow.js")));
    assert.match(readFileSync(join(dir, "skills/sdlc/SKILL.md"), "utf8"), /chicio-labs-sdlc:workflow/);
});
