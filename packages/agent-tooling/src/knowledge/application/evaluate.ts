import type { Note } from "../domain/note.ts";
import { knowledgeGraph } from "../domain/graph.ts";
import { retrieve, type LexicalSearch } from "../domain/retrieval.ts";

export interface Evaluation {
    group: string;
    query: string;
    expected: string[];
}

export function evaluate(notes: Note[], search: LexicalSearch, cases: Evaluation[]) {
    const graph = knowledgeGraph(
        notes,
        new Set(notes.map((note) => note.owner).concat(notes.flatMap((note) => note["applies-to"]))),
    );
    if (!cases.length) {
        throw new Error("Empty evaluation");
    }
    const rows = cases.map(({ group, query, expected }) => {
        if (!expected.length || expected.some((id) => !graph.lookup(id))) {
            throw new Error("Missing evaluation target for " + query);
        }
        const hits = retrieve(graph, search, { text: query });
        const ids = hits.map((hit) => hit.id);
        const rank = ids.findIndex((id) => expected.includes(id)) + 1;
        const recall = expected.filter((id) => ids.includes(id)).length / expected.length;
        return {
            group,
            query,
            rank: rank || null,
            recall,
            reciprocal: rank ? 1 / rank : 0,
            characters: JSON.stringify(hits).length,
            duplicates: ids.length - new Set(ids).size,
        };
    });
    const mean = (key: "recall" | "reciprocal" | "characters" | "duplicates") =>
        rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
    return {
        recallAt5: mean("recall"),
        mrrAt5: mean("reciprocal"),
        characters: mean("characters"),
        duplicates: mean("duplicates"),
        rows,
    };
}
