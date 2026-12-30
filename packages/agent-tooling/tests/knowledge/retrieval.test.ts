import { test } from "node:test";
import assert from "node:assert/strict";
import { KnowledgeGraph } from "../../src/knowledge/domain/knowledge-graph.ts";
import { retrieve } from "../../src/knowledge/domain/knowledge-retrieval.ts";
import { newKnowledgeNote } from "../../src/knowledge/infrastructure/markdown.ts";
import { bm25, buildIndex } from "../../src/knowledge/infrastructure/bm25.ts";

function example(title: string) {
    return newKnowledgeNote({ title, type: "pitfall", body: "Playwright test", summary: "browser", owner: "root" });
}

test("BM25 scores rare terms and returns compact explainable canonical hits", () => {
    const a = example("Timeout"),
        b = example("Chromium"),
        c = example("Chromium");
    c.status = "archived";
    b.relations = [{ type: "supersedes", target: a.id }];
    b.appliesTo = ["website"];
    const notes = [a, b, c];
    const graph = new KnowledgeGraph(notes, new Set(["root", "website"]));
    const search = bm25(buildIndex(notes));
    assert.ok(search("timeout").get(a.id)! > search("chromium").get(b.id)!);
    const result = retrieve(graph, search, {
        text: "playwright timeout",
        owner: "website",
        preferredKinds: ["pitfall"],
    });
    assert.deepEqual(
        result.map((x) => x.id),
        [b.id],
    );
    assert.equal(result[0].signals.role, 1);
    assert.ok(result[0].signals.applicability);
    assert.equal("body" in result[0], false);
    assert.equal(retrieve(graph, search, { text: "playwright", history: true }).length, 3);
    assert.deepEqual(retrieve(graph, search, { text: "constructor" }), []);
    assert.throws(() => retrieve(graph, search, { text: "test", limit: -1 }));
});

test("BM25 scores repeated terms with length normalization and counts a query term once", () => {
    const search = bm25({ lengths: { a: 4, b: 2 }, postings: { test: [["a", 2]] } });
    // N=2, df=1, avgdl=3. IDF=ln(2), denominator=2+1.2*(.25+.75*4/3)=3.5.
    const expected = (Math.log(2) * 4.4) / 3.5;
    assert.ok(Math.abs(search("test test").get("a")! - expected) < 1e-12);
});
