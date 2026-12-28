import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../../src/knowledge/application/evaluate.ts";
import { fromInput } from "../../src/knowledge/infrastructure/markdown.ts";

test("evaluation captures hits, misses and missing labels", () => {
    const [a, b] = ["first", "second"].map((title) =>
        fromInput({ title, owner: "root", summary: "x", body: "x", type: "lesson" }, true),
    );
    const search = (q: string) =>
        new Map(
            q === "miss"
                ? []
                : [
                      [a.id, 2],
                      [b.id, 1],
                  ],
        );
    const label = { group: "test", query: "hit", expected: [b.id] };
    const result = evaluate([a, b], search, [label, { ...label, query: "miss" }]);
    assert.equal(result.recallAt5, 0.5);
    assert.equal(result.mrrAt5, 0.25);
    assert.throws(() => evaluate([a], search, [label]), /Missing evaluation target/);
});
