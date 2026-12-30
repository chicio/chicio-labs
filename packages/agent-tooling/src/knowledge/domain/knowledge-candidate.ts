import type { Origin } from "./knowledge-note.ts";

export interface KnowledgeCandidate {
    observation: string;
    evidence: string;
    origin?: Origin;
}

export function uniqueCandidates(candidates: KnowledgeCandidate[]) {
    const entries = new Map(candidates.map((candidate) => [JSON.stringify(candidate), candidate] as const));
    return [...entries.keys()].sort().map((key) => entries.get(key)!);
}
