import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { createKnowledge } from "../../src/knowledge/composition-root.ts";
import { migrationPlan } from "../../src/knowledge/infrastructure/migration.ts";
import { evaluateShared } from "../../src/knowledge/evaluation.ts";
import { posts } from "../../src/knowledge/infrastructure/posts.ts";

const root = resolve(import.meta.dirname, "../../../..");

test("migration reconciles all original files without leaving project copies in native memory", () => {
    const db = createKnowledge(root);
    const plan = migrationPlan();
    assert.equal(new Set(plan.map((x) => x.source)).size, 188);
    const ids = new Set<string>();
    for (const item of plan) {
        const original = join(root, ".claude/agent-memory", item.source);
        if (item.outcome === "native") {
            continue;
        }
        assert.equal(existsSync(original), false, item.source);
        ids.add(db.get(item.target).id);
    }
    assert.equal(ids.size, 186);
});

test("critical queries retrieve the relevant note in the top five", () => {
    const result = evaluateShared(createKnowledge(root).notes);
    for (const query of ["browserType.launch Timeout", "Mermaid diagram support in Posts"]) {
        assert.equal(result.rows.find((row) => row.query === query)?.recall, 1, query);
    }
    assert.equal(result.rows.length, 18);
    assert.equal(result.duplicates, 0);
});

test("native memory stays enabled and the Writer uses the current Post archive", () => {
    for (const name of ["implementer", "code-reviewer", "bug-investigator", "writer"]) {
        const plugin = name === "writer" ? "website-content" : "chicio-labs-sdlc";
        const role = readFileSync(join(root, "ai-plugins/claude-code", plugin, "agents", name + ".md"), "utf8");
        assert.match(role, /memory: project/);
        assert.match(role, /Native Claude Code memory/);
        assert.ok(existsSync(join(root, ".claude/agent-memory", plugin + "-" + name, "MEMORY.md")));
    }
    const inventory = posts(root);
    assert.ok(inventory.length > 0);
    assert.ok(inventory.every((x) => x.title && x.path.endsWith("content.mdx")));
});
