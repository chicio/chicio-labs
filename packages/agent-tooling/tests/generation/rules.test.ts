import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { agentsMarkdown } from "../../src/generation/infrastructure/adapters/shared/agents-md-renderer.ts";
import { claudeRules } from "../../src/generation/infrastructure/adapters/claude-code/rule-distributor.ts";
import { guidanceReader } from "../../src/generation/infrastructure/filesystem/guidance-reader.ts";

test("only shared rules enter the index and Claude retains path scopes", () => {
    const reader = guidanceReader(join(import.meta.dirname, "../../../.."));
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

test("sibling rule links resolve before and after distribution", () => {
    const root = join(import.meta.dirname, "../../../..");
    const rules = guidanceReader(root).sharedRules();
    const targets = new Set<string>();
    for (const rule of rules) {
        assert.doesNotMatch(rule.body, /packages\/agent-tooling\/rules\//);
        for (const [, target] of rule.body.matchAll(/\]\(\.\/([\w-]+\.md)\)/g)) {
            targets.add(target);
            for (const dir of ["packages/agent-tooling/rules", ".claude/rules"]) {
                assert.ok(existsSync(join(root, dir, target)), dir + "/" + target);
            }
        }
    }
    assert.ok(targets.has("component-architecture.md"));
});
