import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { lstatSync, readFileSync } from "node:fs";
import { readExternalSkills } from "../../src/generation/infrastructure/filesystem/guidance-reader.ts";
import { copySkills } from "../../src/generation/infrastructure/adapters/shared/skill-distributor.ts";

test("every installed file is distributed byte for byte without links", () => {
    const root = join(import.meta.dirname, "../../../..");
    const skills = readExternalSkills(root);
    assert.ok(skills.length);
    for (const client of [".agents", ".claude"]) {
        for (const skill of skills) {
            assert.ok(lstatSync(join(root, client, "skills", skill.name)).isDirectory());
        }
        for (const file of copySkills(client + "/skills")(skills)) {
            const path = join(root, file.path);
            assert.ok(lstatSync(path).isFile());
            assert.deepEqual(readFileSync(path), file.content);
            assert.equal(Boolean(lstatSync(path).mode & 0o111), file.executable);
        }
    }
    assert.ok(copySkills("third")(skills).every((f) => f.path.startsWith("third/")));
});
