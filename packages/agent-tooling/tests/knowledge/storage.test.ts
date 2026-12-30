import { inbox } from "../../src/knowledge/infrastructure/inbox.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createKnowledge } from "../../src/knowledge/composition-root.ts";
import { workspaceDirectories } from "../../src/knowledge/infrastructure/workspaces.ts";
import { fromInput } from "../../src/knowledge/infrastructure/markdown.ts";

test("discovers Website and Agent Tooling in Chicio Labs", () => {
    const dirs = workspaceDirectories(resolve(import.meta.dirname, "../../../.."));
    assert.equal(dirs.get("website")?.endsWith("apps/website/docs/knowledge"), true);
    assert.ok(dirs.has("agent-tooling"));
});

test("round trips Markdown and validates before persisting", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(join(root, "package.json"), '{"workspaces":["apps/*"]}');
    mkdirSync(join(root, "apps/site"), { recursive: true });
    writeFileSync(join(root, "apps/site/package.json"), '{"name":"site"}');
    const note = fromInput({ title: "A: B", summary: "context", body: "# text", owner: "site", type: "lesson" }, true);
    const id = createKnowledge(root).save(note, false);
    const db = createKnowledge(root);
    assert.deepEqual(db.get(id), note);
    assert.throws(() => db.save({ ...note, owner: "missing" }, true));
    assert.throws(() => db.save(note, false));
    db.save({ ...note, body: "revised" }, true);
    assert.equal(createKnowledge(root).get(id).body, "revised");
    symlinkSync("apps/site/docs", join(root, "docs"));
    assert.throws(() => createKnowledge(root), /symlink/);
});

test("inbox survives a new session and acknowledges only named batches", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-inbox-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const candidate = { observation: "lesson", evidence: "source" };
    const a = inbox(root).enqueue([candidate]);
    const b = inbox(root).enqueue([candidate]);
    assert.equal(inbox(root).pending().length, 2);
    assert.throws(() => inbox(root).acknowledge("../"));
    assert.throws(() => inbox(root).enqueue([]));
    inbox(root).acknowledge(a.id);
    assert.deepEqual(inbox(root).pending(), [{ id: b.id, candidates: [candidate] }]);
});
