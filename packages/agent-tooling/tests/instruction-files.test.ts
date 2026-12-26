import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { checkProjectInstructions, generateProjectInstructions } from "../src/application/project-instructions.ts";
import { readGuidance } from "../src/infrastructure/shared-guidance-files.ts";
import { instructionFiles } from "../src/infrastructure/instruction-files.ts";

function checkout(t: TestContext) {
    const root = mkdtempSync(join(tmpdir(), "agent-tooling-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    return root;
}

test("a fresh checkout loads shared guidance once and keeps Claude dispatch separate", (t) => {
    const root = checkout(t);
    const source = join(import.meta.dirname, "../../..");
    const files = instructionFiles(source, root, readGuidance(source).rules);
    generateProjectInstructions(files);
    const shared = readFileSync(join(root, "AGENTS.md"), "utf8");
    const claude = readFileSync(join(root, "CLAUDE.md"), "utf8");
    assert.ok(Buffer.byteLength(shared) < 32768);
    assert.match(shared, /BEGIN:nextjs-agent-rules/);
    assert.doesNotMatch(shared, /\/chicio-labs-sdlc:sdlc/);
    assert.match(claude, /^@AGENTS\.md\n/);
    assert.match(claude, /\/chicio-labs-sdlc:sdlc/);
    assert.doesNotMatch(claude, /## Project Overview/);
    assert.deepEqual(checkProjectInstructions(files), []);
});

test("check reports missing and modified files without writing either", (t) => {
    const root = checkout(t);
    const source = join(import.meta.dirname, "../../..");
    const files = instructionFiles(source, root, readGuidance(source).rules);
    const claude = join(root, "CLAUDE.md");
    writeFileSync(claude, "edited");
    assert.deepEqual(checkProjectInstructions(files), ["AGENTS.md", "CLAUDE.md"]);
    assert.equal(readFileSync(claude, "utf8"), "edited");
    assert.equal(existsSync(join(root, "AGENTS.md")), false);
    generateProjectInstructions(files);
    assert.deepEqual(checkProjectInstructions(files), []);
});
