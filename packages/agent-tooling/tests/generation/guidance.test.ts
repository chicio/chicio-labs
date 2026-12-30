import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateGuidance } from "../../src/generation/application/use-cases/generate-guidance.ts";
import { checkGuidance } from "../../src/generation/application/use-cases/check-guidance.ts";
import { artifactStore } from "../../src/generation/infrastructure/filesystem/artifact-store.ts";

test("check is read only and generation writes only drift", (t) => {
    const root = mkdtempSync(join(tmpdir(), "guidance-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const store = artifactStore(root, ["rules"]);
    const outputs = [{ path: "rules/a", content: "x" }];
    assert.deepEqual(checkGuidance(store, outputs), outputs);
    assert.deepEqual(checkGuidance(store, outputs), outputs);
    generateGuidance(store, outputs);
    generateGuidance(
        {
            ...store,
            write() {
                assert.fail("unexpected write");
            },
        },
        outputs,
    );
    writeFileSync(join(root, "rules/a"), "changed");
    assert.deepEqual(checkGuidance(store, outputs), outputs);
    writeFileSync(join(root, "unrelated"), "untouched");
    writeFileSync(join(root, "rules/b"), "unknown");
    assert.throws(() => generateGuidance(store, outputs), /Unmanaged/);
    assert.throws(() => checkGuidance(store, [...outputs, ...outputs]), /Conflicting/);
    symlinkSync(root, join(root, "link"), "dir");
    assert.throws(() => generateGuidance(artifactStore(root, []), [{ path: "link/out", content: "" }]), /symlink/);
});
