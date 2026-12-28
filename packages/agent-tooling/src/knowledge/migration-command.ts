import { previewMigration } from "./infrastructure/migration.ts";
import { evaluationCases } from "./infrastructure/evals.ts";
import { evaluate } from "./application/evaluate.ts";
import { bm25, buildIndex } from "./infrastructure/bm25.ts";

export function migrationPreview(root: string) {
    const { notes, plan } = previewMigration(root);
    const targets = new Map(
        plan.flatMap((item) => (item.outcome === "native" ? [] : [[item.source, item.target] as const])),
    );
    const cases = evaluationCases().map((c) => ({ ...c, expected: c.expected.map((id) => targets.get(id) ?? id) }));
    return {
        sources: plan.length,
        shared: notes.length,
        native: plan.length - notes.length,
        ...evaluate(notes, bm25(buildIndex(notes)), cases),
    };
}
