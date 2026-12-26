import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { realpathSync as actual } from "node:fs";
import { readExternalSkills, externalSkillsRoot } from "../src/infrastructure/shared-guidance-files.ts";

test("both clients resolve each locked skill to the original installed directory", () => {
    const root = join(import.meta.dirname, "../../..");
    const names = readExternalSkills(root);
    assert.ok(names.length > 0);
    for (const name of names) {
        const installed = actual(join(root, externalSkillsRoot, ".agents/skills", name));
        for (const client of [".agents", ".claude"]) {
            assert.equal(actual(join(root, client, "skills", name)), installed);
        }
    }
});
