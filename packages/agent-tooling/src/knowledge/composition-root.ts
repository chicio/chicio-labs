import type { KnowledgeKind } from "./domain/knowledge-note.ts";
import { FileSystemKnowledgeIndexCache, cachedIndex } from "./infrastructure/cache.ts";
import { bm25 } from "./infrastructure/bm25.ts";
import { KnowledgeLibrary } from "./application/library.ts";
import { MarkdownKnowledgeNoteStore } from "./infrastructure/markdown.ts";

const rolePreferences = new Map<string, readonly KnowledgeKind[]>([
    ["bug-investigator", ["diagnosis"]],
    ["code-reviewer", ["pitfall"]],
    ["implementer", ["implementation", "practice"]],
    ["writer", ["preference"]],
]);

export function preferredKinds(role?: string) {
    return role ? rolePreferences.get(role) : undefined;
}

export function createKnowledge(root: string) {
    const cache = new FileSystemKnowledgeIndexCache(root);
    return new KnowledgeLibrary(new MarkdownKnowledgeNoteStore(root), (notes) => bm25(cachedIndex(cache, notes)));
}
