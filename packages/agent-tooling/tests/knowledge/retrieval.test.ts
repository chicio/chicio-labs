import { test } from "node:test";
import assert from "node:assert/strict";
import { knowledgeGraph } from "../../src/knowledge/domain/graph.ts";
import { retrieve } from "../../src/knowledge/domain/retrieval.ts";
import { fromInput } from "../../src/knowledge/infrastructure/markdown.ts";
import { bm25, buildIndex } from "../../src/knowledge/infrastructure/bm25.ts";

function example(title: string) {
    return fromInput({ title, type: "pitfall", body: "Playwright test", summary: "browser", owner: "root" }, true);
}

test("BM25 scores rare terms and returns compact explainable canonical hits", () => {
    const a = example("Timeout"),
        b = example("Chromium"),
        c = example("Chromium");
    c.status = "archived";
    b.relations = [{ type: "supersedes", target: a.id }];
    b["applies-to"] = ["website"];
    const notes = [a, b, c];
    const graph = knowledgeGraph(notes, new Set(["root", "website"]));
    const search = bm25(buildIndex(notes));
    assert.ok(search("timeout").get(a.id)! > search("chromium").get(b.id)!);
    const result = retrieve(graph, search, { text: "playwright timeout", owner: "website", role: "code-reviewer" });
    assert.deepEqual(
        result.map((x) => x.id),
        [b.id],
    );
    assert.ok(result[0].signals.applicability);
    assert.equal("body" in result[0], false);
    assert.equal(retrieve(graph, search, { text: "playwright", history: true }).length, 3);
    assert.deepEqual(retrieve(graph, search, { text: "constructor" }), []);
    assert.throws(() => retrieve(graph, search, { text: "test", limit: -1 }));
});
