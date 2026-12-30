import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { cachedIndex, FileSystemKnowledgeIndexCache } from "../../src/knowledge/infrastructure/cache.ts";
import { preferredKinds } from "../../src/knowledge/composition-root.ts";
import { newKnowledgeNote } from "../../src/knowledge/infrastructure/markdown.ts";

test("recover missing, truncated and stale indexes and surface unexpected errors", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-cache-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const file = join(root, "packages/agent-tooling/.cache/knowledge/bm25.json");
    const cache = new FileSystemKnowledgeIndexCache(root);
    const note = newKnowledgeNote({ title: "First", summary: "context", body: "test", type: "lesson", owner: "root" });
    assert.equal(cache.load("absent"), undefined);
    const original = cachedIndex(cache, [note]);
    assert.deepEqual(cachedIndex(cache, [note]), original);
    writeFileSync(file, "{");
    assert.deepEqual(cachedIndex(cache, [note]), original);
    assert.ok(cachedIndex(cache, [{ ...note, title: "Second" }]).postings.second);
    rmSync(file);
    mkdirSync(file);
    assert.throws(() => cachedIndex(cache, [note]), { code: "EISDIR" });
});

test("read-only storage leaves the computed index available", () => {
    const index = cachedIndex({ load: () => undefined, store: () => "read-only" }, []);
    assert.deepEqual(index, { lengths: {}, postings: {} });
});

test("the project chooses role preferences without inheriting object keys", () => {
    assert.deepEqual(preferredKinds("code-reviewer"), ["pitfall"]);
    assert.equal(preferredKinds("constructor"), undefined);
});
