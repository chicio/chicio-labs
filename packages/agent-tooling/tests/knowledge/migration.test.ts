import { test } from "node:test";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { markdownStore } from "../../src/knowledge/infrastructure/markdown.ts";
import { workspaceDirectories } from "../../src/knowledge/infrastructure/workspaces.ts";
import { previewMigration } from "../../src/knowledge/infrastructure/migration.ts";
import { migrationPreview } from "../../src/knowledge/migration-command.ts";

test("reconcile the original project snapshot and round trip proposed notes without touching the checkout", (t) => {
    const root = resolve(import.meta.dirname, "../../../..");
    const { notes, plan } = previewMigration(root);
    assert.equal(plan.length, 188);
    assert.equal(notes.length, 186);
    const shipped = new Map(
        markdownStore(root)
            .read()
            .map((note) => [note.id, note]),
    );
    for (const note of notes) {
        assert.deepEqual(shipped.get(note.id), note);
    }
    const dir = mkdtempSync(join(tmpdir(), "migration-preview-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ workspaces: ["packages/*"] }));
    for (const name of workspaceDirectories(root).keys()) {
        if (name === "root") {
            continue;
        }
        const folder = join(dir, "packages", encodeURIComponent(name));
        mkdirSync(folder, { recursive: true });
        writeFileSync(join(folder, "package.json"), JSON.stringify({ name }));
    }
    const storage = markdownStore(dir);
    for (const note of notes) {
        storage.save(note);
    }
    const restored = new Map(storage.read().map((note) => [note.id, note]));
    assert.equal(restored.size, notes.length);
    for (const note of notes) {
        assert.deepEqual(restored.get(note.id), note);
    }
    assert.equal(migrationPreview(root).rows.length, 18);
});
