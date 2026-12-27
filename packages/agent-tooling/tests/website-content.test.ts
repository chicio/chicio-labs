import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { websiteContent } from "../src/application/use-cases/website-content.ts";
import { claudeWebsite } from "../src/infrastructure/adapters/claude-code/website-content.ts";
import { codexWebsite } from "../src/infrastructure/adapters/codex/website-content.ts";

test("collection instructions match and Post delegation stays native", () => {
    const outputs = websiteContent(
        (name) =>
            readFileSync(new URL("../skills/custom/website-content/" + name + "/SKILL.md", import.meta.url), "utf8"),
        [claudeWebsite, codexWebsite],
    );
    assert.equal(outputs.length, 6);
    const bodies = new Map(
        outputs.map((output) => {
            assert.doesNotMatch(String(output.content), /\{\{\w+\}\}/);
            return [output.path, String(output.content)] as const;
        }),
    );
    for (const name of ["write-new-manga", "write-new-videogame"]) {
        const path = "-plugins/website-content/skills/" + name + "/SKILL.md";
        assert.ok(bodies.has("claude" + path));
        assert.equal(bodies.get("claude" + path), bodies.get("codex" + path));
    }
    const post = "-plugins/website-content/skills/write-post/SKILL.md";
    assert.match(bodies.get("claude" + post) ?? "", /SendMessage/);
    const codex = bodies.get("codex" + post) ?? "";
    assert.match(codex, /\$write-post/);
    assert.doesNotMatch(codex, /SendMessage|website-content:writer|Skill tool/);
    assert.throws(() => codexWebsite("write-post", "{{unknown}}"), /Unknown/);
});
