import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { externalSkillsRoot, sharedArtifacts } from "../src/application/shared-guidance.ts";
import { insertRuleIndex, claudeRule } from "../src/domain/shared-guidance.ts";
import { readGuidance, syncArtifacts } from "../src/infrastructure/shared-guidance-files.ts";

const source = resolve(import.meta.dirname, "../../..");
function checkout(t: TestContext) {
    const root = mkdtempSync(join(tmpdir(), "guidance-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    return root;
}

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

test("a new locked skill gets both discovery paths without any content adaptation", () => {
    assert.deepEqual(sharedArtifacts({ rules: [], skills: ["new-skill"] }), [
        {
            path: ".agents/skills/new-skill",
            target: "../../packages/agent-tooling/skills/external/.agents/skills/new-skill",
        },
        {
            path: ".claude/skills/new-skill",
            target: "../../packages/agent-tooling/skills/external/.agents/skills/new-skill",
        },
    ]);
});

test("fresh outputs resolve locked skills and their resources without a second installation", (t) => {
    const root = checkout(t);
    const guidance = readGuidance(source);
    cpSync(join(source, externalSkillsRoot), join(root, externalSkillsRoot), { recursive: true });
    const outputs = sharedArtifacts(guidance);
    assert.equal(syncArtifacts(root, outputs, true).length, outputs.length);
    assert.ok(!existsSync(join(root, ".agents")));
    syncArtifacts(root, outputs, false);
    assert.deepEqual(syncArtifacts(root, outputs, false), []);
    for (const name of guidance.skills) {
        const original = join(root, externalSkillsRoot, ".agents/skills", name);
        for (const client of [".agents", ".claude"]) {
            const dir = join(root, client, "skills", name);
            assert.equal(realpathSync(dir), realpathSync(original));
            assert.deepEqual(readFileSync(join(dir, "SKILL.md")), readFileSync(join(original, "SKILL.md")));
        }
    }
    const rule = ".claude/rules/testing.md";
    writeFileSync(join(root, rule), "drift");
    assert.deepEqual(syncArtifacts(root, outputs, true), [rule]);
    assert.equal(readFileSync(join(root, rule), "utf8"), "drift");
    assert.throws(
        () =>
            syncArtifacts(
                root,
                outputs.filter((output) => output.path !== rule),
                true,
            ),
        /Unmanaged/,
    );
});

test("generation never replaces a local skill directory", (t) => {
    const root = checkout(t);
    const dir = join(root, ".agents/skills/local");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "SKILL.md"), "local edits");
    const outputs = sharedArtifacts({ rules: [], skills: ["local"] });
    assert.throws(() => syncArtifacts(root, outputs, false), /Unexpected file/);
    assert.equal(readFileSync(join(dir, "SKILL.md"), "utf8"), "local edits");
});
