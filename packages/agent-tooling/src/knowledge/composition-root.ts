import { retrieve, type Query } from "./domain/retrieval.ts";
import { cachedIndex } from "./infrastructure/cache.ts";
import { bm25 } from "./infrastructure/bm25.ts";
import { library } from "./application/library.ts";
import { markdownStore } from "./infrastructure/markdown.ts";

export function createKnowledge(root: string) {
    const db = library(markdownStore(root));
    return { ...db, search: (q: Query) => retrieve(db.graph, bm25(cachedIndex(root, db.notes)), q) };
}
