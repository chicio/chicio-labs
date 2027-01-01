import assert from "node:assert/strict";
import { test } from "node:test";
import { workflowContract } from "../../src/generation/infrastructure/adapters/claude-code/workflow-contract.ts";
import { resolve } from "node:path";
import { readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";
import { deliveryContracts } from "../../src/generation/infrastructure/adapters/shared/delivery-response-contracts.ts";

const delivery = readDelivery(resolve(import.meta.dirname, "../../../.."), resolve(import.meta.dirname, "../.."));

test("replace only the schema region, reject missing, reversed or duplicate markers", () => {
    const start = "// BEGIN generated delivery contracts";
    const end = "// END generated delivery contracts";
    const source = ["before", start, "stale", end, "after"].join("\n");
    const render = (body: string) =>
        String(workflowContract("workflow.js", body, delivery, deliveryContracts(delivery, {})).content);
    assert.ok(render(source).startsWith("before\n" + start + "\nconst DELIVERY = "));
    assert.ok(render(source).endsWith(end + "\nafter"));
    assert.equal(render(render(source)), render(source));
    for (const invalid of ["", start, end, end + start, source + source]) {
        assert.throws(() => render(invalid), /Expected one/);
    }
});
