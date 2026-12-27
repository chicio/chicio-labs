import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { agentsMarkdown } from "../src/infrastructure/adapters/shared/agents-md-renderer.ts";
import { claudeRules } from "../src/infrastructure/adapters/claude-code/rule-distributor.ts";
import { guidanceReader } from "../src/infrastructure/filesystem/guidance-reader.ts";

test("only shared rules enter the index and Claude retains path scopes", () => {
    const reader = guidanceReader(join(import.meta.dirname, "../../.."));
    const rules = reader.sharedRules();
    for (const rule of [...rules, ...reader.nativeRules()]) {
        assert.equal(claudeRules([rule])[0].content, rule.body);
    }
    const index = String(agentsMarkdown(reader.template(), rules).content);
    for (const rule of rules) {
        assert.ok(index.includes(rule.name));
        for (const pattern of rule.paths) {
            assert.ok(index.includes(pattern));
        }
        if (rule.paths.length) {
            assert.ok(String(claudeRules([rule])[0].content).startsWith("---"));
        }
    }
    assert.ok(!index.includes("`workflow-and-plugins.md`"));
    assert.throws(() => agentsMarkdown("", rules), /marker/);
});
