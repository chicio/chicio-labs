import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { sharedArtifacts } from "../src/application/shared-guidance.ts";
import { readRules, templates, syncArtifacts } from "../src/infrastructure/shared-guidance-files.ts";
import { claudeRules } from "../src/providers/claude-code.ts";
import { universalRules } from "../src/providers/universal.ts";

test("generate both entry points and scoped rules, then detect drift without writing", (t) => {
    const root = mkdtempSync(join(tmpdir(), "instructions-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = join(import.meta.dirname, "../../..");
    const read = templates(source);
    const outputs = sharedArtifacts(
        [{ renderRules: universalRules(read) }, { renderRules: claudeRules(read) }],
        readRules(source),
        [],
    );
    assert.equal(syncArtifacts(root, outputs, true).length, outputs.length);
    assert.ok(!existsSync(join(root, "AGENTS.md")));
    syncArtifacts(root, outputs, false);
    assert.deepEqual(syncArtifacts(root, outputs, false), []);
    const shared = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.ok(Buffer.byteLength(shared) < 32768);
    assert.match(shared, /BEGIN:nextjs-agent-rules/);
    assert.doesNotMatch(shared, /chicio-labs-sdlc:sdlc/);
    assert.match(readFileSync(join(root, "CLAUDE.md"), "utf8"), /^@AGENTS\.md\n[\s\S]*chicio-labs-sdlc:sdlc/);
    const file = ".claude/rules/testing.md";
    writeFileSync(join(root, file), "edited");
    assert.deepEqual(syncArtifacts(root, outputs, true), [file]);
    assert.equal(readFileSync(join(root, file), "utf8"), "edited");
    assert.throws(
        () =>
            syncArtifacts(
                root,
                outputs.filter((o) => o.path !== file),
                true,
            ),
        /Unmanaged/,
    );
});
