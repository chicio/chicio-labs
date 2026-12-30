import { migrationPlan } from "./infrastructure/migration.ts";
import { evaluationCases } from "./infrastructure/evals.ts";
import { evaluate } from "./application/evaluate.ts";
import { bm25, buildIndex } from "./infrastructure/bm25.ts";
import type { Note } from "./domain/knowledge-note.ts";

export function evaluateShared(notes: Note[]) {
    const targets = new Map(
        migrationPlan().flatMap((item) => (item.outcome === "native" ? [] : [[item.source, item.target] as const])),
    );
    const cases = evaluationCases().map((c) => ({ ...c, expected: c.expected.map((id) => targets.get(id) ?? id) }));
    const search = bm25(buildIndex(notes));
    const start = performance.now();
    return { ...evaluate(notes, search, cases), queryBatchMs: performance.now() - start };
}
