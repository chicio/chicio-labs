import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { z } from "zod";
import { candidate } from "../../src/knowledge/infrastructure/schema.ts";

test("the five workflow agent schemas match the candidate contract before origin enrichment", () => {
    const file = new URL("../../../../ai-plugins/claude-code/chicio-labs-sdlc/workflows/workflow.js", import.meta.url);
    const source = readFileSync(file, "utf8");
    const declarations = source.slice(
        source.indexOf("const DELIVERY ="),
        source.indexOf("// END generated delivery contracts"),
    );
    const schemas = runInNewContext(
        declarations + "\n;[IMPLEMENT_SCHEMA,FIX_SCHEMA,REVIEW_SCHEMA,GATE_SCHEMA,SENTINEL_SCHEMA]",
    );
    const { type, properties, required, additionalProperties } = z.toJSONSchema(candidate.omit({ origin: true }));
    for (const schema of schemas) {
        assert.ok(schema.required.includes("knowledgeCandidates"));
        const field = schema.properties.knowledgeCandidates;
        assert.equal(field.type, "array");
        assert.deepEqual(JSON.parse(JSON.stringify(field.items)), { type, properties, required, additionalProperties });
    }
});
