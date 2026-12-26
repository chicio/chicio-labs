import assert from "node:assert/strict";
import { test } from "node:test";
import { insertRuleIndex } from "../src/providers/universal.ts";
import { claudeRule } from "../src/providers/claude-code.ts";

test("all rule scopes are discoverable and Claude frontmatter stays at the start", () => {
    const rules = [
        { name: "common.md", body: "# Global", paths: [] },
        { name: "scoped.md", body: "---\npaths: [a, b]\n---\n[ADR](../../../docs/adr)", paths: ["a", "b"] },
    ];
    const index = insertRuleIndex("<!-- rule-index -->", rules);
    assert.equal(index, "- `common.md` — always\n- `scoped.md` — `a`, `b`");
    assert.ok(claudeRule(rules[1]).startsWith("---\npaths: [a, b]\n---\n[ADR](../../docs/adr)"));
    assert.throws(() => insertRuleIndex("", rules), /marker/);
});
