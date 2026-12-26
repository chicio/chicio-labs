import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { sharedArtifacts } from "../src/application/shared-guidance.ts";
import { codexSkill, insertRuleIndex, claudeRule } from "../src/domain/shared-guidance.ts";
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

test("changes to upstream dispatch require a review", () => {
    assert.throws(() => codexSkill("grill-me", "upstream changed"), /Review/);
    assert.throws(() => codexSkill("new-skill", "Call the Skill tool"), /Review/);
});

test("fresh outputs resolve locked skills and their resources without a second installation", (t) => {
    const root = checkout(t);
    const guidance = readGuidance(source);
    cpSync(join(source, ".claude/skills"), join(root, ".claude/skills"), { recursive: true });
    const outputs = sharedArtifacts(guidance);
    assert.equal(syncArtifacts(root, outputs, true).length, outputs.length);
    assert.ok(!existsSync(join(root, ".agents")));
    syncArtifacts(root, outputs, false);
    assert.deepEqual(syncArtifacts(root, outputs, false), []);
    for (const { name, body, resources } of guidance.skills) {
        const dir = join(root, ".agents/skills", name);
        const skill = readFileSync(join(dir, "SKILL.md"), "utf8");
        assert.doesNotMatch(skill, /Skill tool/);
        if (!body.includes("Skill tool")) {
            assert.equal(skill, body);
        }
        for (const resource of resources) {
            assert.ok(existsSync(join(dir, resource)), name + "/" + resource);
        }
    }
    const grill = join(root, ".agents/skills/grill-with-docs");
    assert.match(readFileSync(join(grill, "SKILL.md"), "utf8"), /\$grilling and \$domain-modeling/);
    assert.match(readFileSync(join(grill, "agents/openai.yaml"), "utf8"), /allow_implicit_invocation: false/);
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

test("a former link cannot redirect an adapted skill write into the upstream copy", (t) => {
    const root = checkout(t);
    const dir = join(root, ".agents/skills");
    mkdirSync(dir, { recursive: true });
    symlinkSync(root, join(dir, "changed"));
    assert.throws(
        () => syncArtifacts(root, [{ path: ".agents/skills/changed/SKILL.md", content: "x" }], false),
        /Expected directory/,
    );
    assert.ok(!existsSync(join(root, "SKILL.md")));
});
