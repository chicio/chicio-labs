import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { syncInstructions } from "./instructions.js";

function checkout(t) {
    const root = mkdtempSync(join(tmpdir(), "agent-tooling-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    return root;
}

test("a fresh checkout loads shared guidance once and keeps Claude dispatch separate", (t) => {
    const root = checkout(t);
    syncInstructions(root, false);
    const shared = readFileSync(join(root, "AGENTS.md"), "utf8");
    const claude = readFileSync(join(root, "CLAUDE.md"), "utf8");
    assert.ok(Buffer.byteLength(shared) < 32768);
    assert.match(shared, /BEGIN:nextjs-agent-rules/);
    assert.doesNotMatch(shared, /\/chicio-labs-sdlc:sdlc/);
    assert.match(claude, /^@AGENTS\.md\n/);
    assert.match(claude, /\/chicio-labs-sdlc:sdlc/);
    assert.doesNotMatch(claude, /## Project Overview/);
    assert.deepEqual(syncInstructions(root, false), []);
});

test("check reports missing and modified files without writing either", (t) => {
    const root = checkout(t);
    const claude = join(root, "CLAUDE.md");
    writeFileSync(claude, "edited");
    assert.deepEqual(syncInstructions(root, true), ["AGENTS.md", "CLAUDE.md"]);
    assert.equal(readFileSync(claude, "utf8"), "edited");
    assert.equal(existsSync(join(root, "AGENTS.md")), false);
    syncInstructions(root, false);
    assert.deepEqual(syncInstructions(root, true), []);
});
