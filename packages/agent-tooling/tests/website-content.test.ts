import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { websiteContent } from "../src/application/use-cases/website-content.ts";
import { claudeWebsite } from "../src/infrastructure/adapters/claude-code/website-content.ts";
import { codexWebsite } from "../src/infrastructure/adapters/codex/website-content.ts";

test("collection scripts are distributed and Post delegation stays native", () => {
    const outputs = websiteContent(
        (name) =>
            readFileSync(new URL("../skills/custom/website-content/" + name + "/SKILL.md", import.meta.url), "utf8"),
        [claudeWebsite, codexWebsite],
    );
    assert.equal(outputs.length, 8);
    const bodies = new Map(
        outputs.map((output) => {
            assert.doesNotMatch(String(output.content), /\{\{\w+\}\}/);
            return [output.path, String(output.content)] as const;
        }),
    );
    for (const name of ["write-new-manga", "write-new-videogame", "write-new-console"]) {
        const path = "/website-content/skills/" + name + "/SKILL.md";
        assert.ok(bodies.has("ai-plugins/claude-code" + path));
        for (const client of ["ai-plugins/claude-code", "ai-plugins/codex"]) {
            const body = bodies.get(client + path) ?? "";
            const scripts = [...body.matchAll(/uv run --script (\S+\.py)/g)];
            assert.equal(scripts.length, name === "write-new-console" ? 1 : 2);
            for (const [, script] of scripts) {
                assert.ok(script.startsWith(client + path.slice(0, -8)));
                const root = new URL("../../../", import.meta.url);
                const file = script.split("/").at(-1);
                const source = file === "prepare-photos.py" ? "resources" : "website-content/" + name;
                assert.deepEqual(
                    readFileSync(new URL(script, root)),
                    readFileSync(new URL("../skills/custom/" + source + "/" + file, import.meta.url)),
                );
            }
            assert.ok(
                !existsSync(
                    new URL("../../../" + client + path.slice(0, -8) + "igdb-platform-mapping.json", import.meta.url),
                ),
            );
        }
    }
    const post = "/website-content/skills/write-post/SKILL.md";
    assert.match(bodies.get("ai-plugins/claude-code" + post) ?? "", /SendMessage/);
    const codex = bodies.get("ai-plugins/codex" + post) ?? "";
    assert.match(codex, /\$write-post/);
    assert.doesNotMatch(codex, /SendMessage|website-content:writer|Skill tool/);
    assert.throws(() => codexWebsite("write-post", "{{unknown}}"), /Unknown/);
});
