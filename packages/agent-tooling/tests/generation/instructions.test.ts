import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { guidanceReader } from "../../src/generation/infrastructure/filesystem/guidance-reader.ts";
import { agentsMarkdown } from "../../src/generation/infrastructure/adapters/shared/agents-md-renderer.ts";

test("one shared entry point and separate Claude workflow guidance", () => {
    const root = join(import.meta.dirname, "../../../..");
    const reader = guidanceReader(root);
    const artifact = agentsMarkdown(reader.template(), reader.sharedRules());
    assert.equal(artifact.path, "AGENTS.md");
    assert.equal(artifact.content, readFileSync(join(root, artifact.path), "utf8"));
    assert.ok(!existsSync(join(root, "CLAUDE.md")));
    assert.match(readFileSync(join(root, ".claude/rules/workflow-and-plugins.md"), "utf8"), /chicio-labs-sdlc:sdlc/);
});
