import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/extract-knowledge-candidates.mjs", import.meta.url));

function extract(value) {
    return spawnSync(process.execPath, [script], { input: JSON.stringify(value), encoding: "utf8" });
}

test("collect every completed stage regardless of verdict and omit unrelated payloads", () => {
    const a = { observation: "unit", evidence: "trace" };
    const b = { observation: "integration", evidence: "log" };
    const units = [{}, { knowledgeCandidates: [a], unrelated: "omit" }];
    for (const status of ["failed", "blocked", "environment", "future", undefined]) {
        const result = extract({ status, units, integration: { knowledgeCandidates: [b] } });
        assert.equal(result.status, 0);
        assert.deepEqual(JSON.parse(result.stdout), [a, b]);
    }
    assert.deepEqual(JSON.parse(extract({ units, integration: null }).stdout), [a]);
});

test("reject malformed stages without emitting partial output", () => {
    for (const input of [
        {},
        { units: [] },
        { units: [null], integration: null },
        { units: [], integration: [] },
        { units: [{ knowledgeCandidates: [1] }], integration: { knowledgeCandidates: null } },
    ]) {
        const result = extract(input);
        assert.notEqual(result.status, 0);
        assert.equal(result.stdout, "");
    }
});
