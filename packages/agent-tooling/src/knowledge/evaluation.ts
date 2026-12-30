import { evaluationCases } from "./infrastructure/evals.ts";
import { evaluate } from "./application/evaluate.ts";
import { bm25, buildIndex } from "./infrastructure/bm25.ts";
import type { Note } from "./domain/knowledge-note.ts";

export function evaluateShared(notes: Note[]) {
    const cases = evaluationCases();
    const search = bm25(buildIndex(notes));
    const start = performance.now();
    return { ...evaluate(notes, search, cases), queryBatchMs: performance.now() - start };
}
