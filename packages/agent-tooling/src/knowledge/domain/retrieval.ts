import type { Note } from "./note.ts";
import type { knowledgeGraph } from "./graph.ts";

export interface Query {
    text: string;
    owner?: string;
    file?: string;
    role?: string;
    history?: boolean;
    limit?: number;
}

export type LexicalSearch = (text: string) => Map<string, number>;

const preferences: Record<string, string[]> = {
    "bug-investigator": ["diagnosis"],
    "code-reviewer": ["pitfall"],
    implementer: ["implementation", "practice"],
    writer: ["preference"],
};

function rank(note: Note, q: Query, score: number) {
    const query = q.text.toLowerCase();
    const signals: Record<string, number> = { bm25: score };
    if (query && note.title.toLowerCase().includes(query)) {
        signals.title = 3;
    }
    if (q.owner === note.owner) {
        signals.owner = 2;
    }
    if (q.owner && note["applies-to"].includes(q.owner)) {
        signals.applicability = 2;
    }
    if (q.file && note.sources.some((s) => s.type === "file" && s.reference === q.file)) {
        signals.file = 4;
    }
    if (note.topics.some((t) => query.includes(t.toLowerCase()))) {
        signals.topic = 2;
    }
    if (q.role && preferences[q.role]?.includes(note.type)) {
        signals.role = 1;
    }
    if (note.status === "stale") {
        signals.stale = -1;
    }
    return {
        id: note.id,
        title: note.title,
        summary: note.summary,
        status: note.status,
        owner: note.owner,
        signals,
        score: Object.values(signals).reduce((a, b) => a + b, 0),
        verified: note.lastVerifiedAt ?? "",
    };
}

export function retrieve(graph: ReturnType<typeof knowledgeGraph>, search: LexicalSearch, q: Query) {
    const limit = q.limit ?? 5;
    if (!Number.isInteger(limit) || limit < 1 || !q.text.trim()) {
        throw new Error("Provide a search query and positive limit");
    }
    const candidates = new Map<string, number>();
    for (const [id, score] of search(q.text)) {
        const key = q.history ? id : graph.canonical(id);
        candidates.set(key, Math.max(score, candidates.get(key) ?? 0));
    }
    return [...candidates]
        .flatMap(([id, score]) => {
            const note = graph.lookup(id);
            if (!note || (!q.history && note.status === "archived")) {
                return [];
            }
            return [{ ...rank(note, q, score), canonical: graph.canonical(id) }];
        })
        .sort((a, b) => b.score - a.score || b.verified.localeCompare(a.verified) || a.id.localeCompare(b.id))
        .slice(0, limit);
}
