import { FileSystemKnowledgeInbox } from "../../src/knowledge/infrastructure/inbox.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createKnowledge } from "../../src/knowledge/composition-root.ts";
import { workspaceDirectories } from "../../src/knowledge/infrastructure/workspaces.ts";
import { newKnowledgeNote } from "../../src/knowledge/infrastructure/markdown.ts";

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
    const note = newKnowledgeNote({ title: "A: B", summary: "context", body: "# text", owner: "site", type: "lesson" });
    const db = createKnowledge(root);
    const id = db.create(note);
    assert.deepEqual(db.get(id), note);
    assert.throws(() => db.update({ ...note, owner: "missing" }));
    assert.throws(() => db.create(note));
    db.update({ ...note, title: "renamed", body: "revised" });
    assert.equal(db.get(id).body, "revised");
    assert.equal(db.search({ text: "revised" })[0].id, id);
    assert.equal(createKnowledge(root).get(id).body, "revised");
    symlinkSync("apps/site/docs", join(root, "docs"));
    assert.throws(() => createKnowledge(root), /symlink/);
});

test("inbox survives a new session and acknowledges only named batches", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-inbox-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const candidate = { observation: "lesson", evidence: "source" };
    const a = new FileSystemKnowledgeInbox(root).enqueue([candidate]);
    const b = new FileSystemKnowledgeInbox(root).enqueue([candidate]);
    assert.equal(new FileSystemKnowledgeInbox(root).pending().length, 2);
    assert.throws(() => new FileSystemKnowledgeInbox(root).acknowledge("../"));
    assert.throws(() => new FileSystemKnowledgeInbox(root).enqueue([]));
    new FileSystemKnowledgeInbox(root).acknowledge(a.id);
    assert.deepEqual(new FileSystemKnowledgeInbox(root).pending(), [{ id: b.id, candidates: [candidate] }]);
});
