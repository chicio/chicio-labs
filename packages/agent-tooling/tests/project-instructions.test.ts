import assert from "node:assert/strict";
import { test } from "node:test";
import { sharedArtifacts, type SkillDistributor } from "../src/application/shared-guidance.ts";
import { skillLinks } from "../src/providers/skill-links.ts";

test("two clients reuse one distributor and a third supplies its own", () => {
    let calls = 0;
    const shared: SkillDistributor = (skills) => {
        calls++;
        return skillLinks("source", ".agents/skills")(skills);
    };
    const outputs = sharedArtifacts(
        [
            { distributeSkills: shared },
            { distributeSkills: shared },
            { distributeSkills: skillLinks("source", "custom") },
        ],
        [],
        ["demo"],
    );
    assert.equal(calls, 1);
    assert.deepEqual(outputs, [
        { path: ".agents/skills/demo", target: "../../source/demo" },
        { path: "custom/demo", target: "../source/demo" },
    ]);
});
test("conflicting destinations fail before writing", () => {
    assert.throws(
        () =>
            sharedArtifacts(
                ["a", "b"].map((source) => ({ distributeSkills: skillLinks(source, "custom") })),
                [],
                ["demo"],
            ),
        /Conflicting/,
    );
});
