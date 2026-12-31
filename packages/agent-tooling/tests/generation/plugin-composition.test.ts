import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { plan } from "./plugin-fixture.ts";

test("a new Project Plugin needs only sources and configuration", (t) => {
    const root = mkdtempSync(join(tmpdir(), "plugin-composition-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));

    function write(path: string, value: string | object) {
        const file = join(root, "packages/agent-tooling", path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
    }

    const plugin = {
        name: "example",
        description: "Demo",
        agents: ["helper"],
        skills: { demo: { resources: ["a.py"] } },
    };
    const manifest = "plugins/example/plugin.json";
    write(manifest, plugin);
    write("plugins/example/claude-code.json", { author: { name: "Author", url: "https://example.com" } });
    write("plugins/example/codex.json", { version: "1.0.0" });
    write("agents/helper/instructions.md", "Use {{skill:demo}}");
    write("agents/helper/claude.frontmatter.yaml", "name: helper\n");
    write("agents/helper/codex.json", { description: "Helper", fragments: {} });
    write(
        "skills/custom/example/demo/SKILL.md",
        "---\nname: demo\ndescription: Demo\n---\n{{pluginName}} {{skill:demo}} {{agent:helper}} {{skillDirectory}}",
    );
    assert.throws(() => plan(root), /Missing resource/);
    write("skills/custom/resources/a.py", "print(1)");
    const { outputs } = plan(root);
    const files = new Map(outputs.map((x) => [x.path, String(x.content)]));
    assert.equal(files.size, 8);
    assert.match(files.get(".codex/agents/helper.toml") ?? "", /Use \$demo/);
    assert.match(files.get("ai-plugins/claude-code/example/agents/helper.md") ?? "", /Use \/example:demo/);
    for (const [client, command] of [
        ["codex", "$demo helper"],
        ["claude-code", "/example:demo example:helper"],
    ]) {
        const dir = "ai-plugins/" + client + "/example/skills/demo";
        assert.ok(files.get(dir + "/SKILL.md")?.endsWith("example " + command + " " + dir));
        assert.equal(files.get(dir + "/a.py"), "print(1)");
    }
    write(manifest, { ...plugin, skills: { demo: { targets: ["unknown"] } } });
    assert.throws(() => plan(root), /Unknown skill target/);
    write(manifest, { ...plugin, agents: ["helper", "helper"] });
    assert.throws(() => plan(root), /repeated agent/);
    write(manifest, { ...plugin, skills: {} });
    assert.throws(() => plan(root), /Unregistered skills/);
    write(manifest, plugin);
    write("plugins/example/unknown.json", {});
    assert.throws(() => plan(root), /Unsupported harness/);
});
