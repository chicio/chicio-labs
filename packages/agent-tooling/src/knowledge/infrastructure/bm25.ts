import type { Note } from "../domain/knowledge-note.ts";
import type { LexicalSearch } from "../domain/knowledge-retrieval.ts";

export function tokens(text: string) {
    return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export interface Index {
    lengths: Record<string, number>;
    postings: Record<string, [string, number][]>;
}

export function buildIndex(notes: readonly Note[]): Index {
    const postings = new Map<string, [string, number][]>();
    const lengths: Record<string, number> = {};
    for (const note of notes) {
        const words = tokens([note.title, note.title, note.summary, ...note.topics, note.body].join(" "));
        lengths[note.id] = words.length;
        const counts = new Map<string, number>();
        for (const word of words) {
            counts.set(word, (counts.get(word) ?? 0) + 1);
        }
        for (const [word, n] of counts) {
            const hits = postings.get(word) ?? [];
            hits.push([note.id, n]);
            postings.set(word, hits);
        }
    }
    return { lengths, postings: Object.fromEntries(postings) };
}

// See docs/knowledge-management.md for the BM25 formula and Lucene IDF variant.
export function bm25({ lengths, postings }: Index): LexicalSearch {
    const sizes = Object.values(lengths);
    const count = sizes.length;
    const average = sizes.reduce((a, b) => a + b, 0) / count || 1;
    const k = 1.2;
    const b = 0.75;
    return (text) => {
        const scores = new Map<string, number>();
        for (const term of new Set(tokens(text))) {
            if (!Object.hasOwn(postings, term)) {
                continue;
            }
            const hits = postings[term];
            const idf = Math.log(1 + (count - hits.length + 0.5) / (hits.length + 0.5));
            for (const [id, tf] of hits) {
                const weight = (tf * (k + 1)) / (tf + k * (1 - b + (b * lengths[id]) / average));
                scores.set(id, (scores.get(id) ?? 0) + idf * weight);
            }
        }
        return scores;
    };
}
