import { test } from "node:test";
import assert from "node:assert/strict";
import { KnowledgeGraph } from "../../src/knowledge/domain/knowledge-graph.ts";
import { changeStatus, type Note } from "../../src/knowledge/domain/knowledge-note.ts";
import { metadata } from "../../src/knowledge/infrastructure/schema.ts";

const owners = new Set(["root", "website"]);
const base = {
    schemaVersion: 1,
    id: "01900000-0000-7000-8000-000000000001",
    type: "lesson",
    status: "active",
    title: "A",
    summary: "B",
};

function note(n: number, relations: Note["relations"] = []): Note {
    return { ...metadata.parse(base), owner: "root", id: String(n), body: "Example", relations };
}

test("schema rejects unknown versions, malformed dates and blank summaries", () => {
    for (const patch of [
        { schemaVersion: 2 },
        { createdAt: "2026-02-31" },
        { summary: " " },
        { topics: ["x", "x"] },
        { id: "bad" },
    ]) {
        assert.throws(() => metadata.parse({ ...base, ...patch }));
    }
    assert.throws(() => changeStatus(changeStatus(note(1), "archived"), "stale"));
});

test("resolves replacement chains and symmetric discovery without mutating notes", () => {
    const graph = new KnowledgeGraph(
        [note(1, [{ type: "duplicate-of", target: "2" }]), note(2), note(3, [{ type: "supersedes", target: "2" }])],
        owners,
    );
    assert.equal(graph.canonical("1"), "3");
    assert.deepEqual(graph.related("2"), ["1", "3"]);
});

test("rejects orphaned, cyclic, ambiguous or invalid ownership", () => {
    for (const type of ["extends", "depends-on", "duplicate-of", "supersedes"] as const) {
        assert.throws(
            () => new KnowledgeGraph([note(1, [{ type, target: "2" }]), note(2, [{ type, target: "1" }])], owners),
            /cycle/,
        );
    }
    assert.throws(() => new KnowledgeGraph([note(1), note(1)], owners), /Duplicate/);
    assert.throws(() => new KnowledgeGraph([{ ...note(1), appliesTo: ["unknown"] }], owners), /scope/);
    assert.throws(() => new KnowledgeGraph([note(1, [{ type: "related-to", target: "2" }])], owners), /Invalid/);
    assert.throws(
        () =>
            new KnowledgeGraph(
                [
                    note(1),
                    note(2, [{ type: "supersedes", target: "1" }]),
                    note(3, [{ type: "supersedes", target: "1" }]),
                ],
                owners,
            ),
        /Ambiguous/,
    );
});
