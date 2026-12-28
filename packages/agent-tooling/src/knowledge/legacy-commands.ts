import { legacyInventory } from "./infrastructure/legacy.ts";
import { evaluationCases } from "./infrastructure/evals.ts";
import { evaluate } from "./application/evaluate.ts";
import { bm25, buildIndex } from "./infrastructure/bm25.ts";
import { knowledgeGraph } from "./domain/graph.ts";
import { retrieve } from "./domain/retrieval.ts";

export function legacyCommand(root: string, command: string, args: string[]) {
    const inventory = legacyInventory(root);
    if (command === "inventory") {
        return inventory.map(({ note, ...entry }) => entry);
    }
    const notes = inventory.map((x) => x.note);
    const search = bm25(buildIndex(notes));
    if (command === "legacy-search") {
        return retrieve(knowledgeGraph(notes, new Set(["root"])), search, { text: args.join(" ") });
    }
    if (command === "legacy-read") {
        const entry = inventory.find((x) => x.source === args[0]);
        if (!entry) {
            throw new Error("Unknown source");
        }
        return entry.note;
    }
    const start = performance.now();
    const result = evaluate(notes, search, evaluationCases());
    return { ...result, queryBatchMs: performance.now() - start };
}
