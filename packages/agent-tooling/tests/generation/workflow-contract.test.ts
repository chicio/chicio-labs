import assert from "node:assert/strict";
import { test } from "node:test";
import { workflowContract } from "../../src/generation/infrastructure/adapters/claude-code/workflow-contract.ts";

test("replace only the schema region, reject missing, reversed or duplicate markers", () => {
    const start = "// BEGIN generated candidate schema";
    const end = "// END generated candidate schema";
    const source = ["before", start, "stale", end, "after"].join("\n");
    const render = (body: string) => String(workflowContract("workflow.js", body, {}).content);
    assert.equal(render(source), source.replace("stale", "const CANDIDATES = {}"));
    assert.equal(render(render(source)), render(source));
    for (const invalid of ["", start, end, end + start, source + source]) {
        assert.throws(() => render(invalid), /Expected one/);
    }
});
