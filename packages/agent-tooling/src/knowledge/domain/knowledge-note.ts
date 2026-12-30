export const kinds = ["implementation", "lesson", "pitfall", "diagnosis", "practice", "preference"] as const;
export const relations = ["related-to", "extends", "depends-on", "supersedes", "duplicate-of"] as const;
export const states = ["active", "stale", "archived"] as const;
export type KnowledgeKind = (typeof kinds)[number];
export type Relation = { type: (typeof relations)[number]; target: string };
export type Origin = { harness?: string; model?: string; agent?: string };
export interface Metadata {
    schemaVersion: 1;
    id: string;
    title: string;
    summary: string;
    type: KnowledgeKind;
    status: (typeof states)[number];
    topics: string[];
    appliesTo: string[];
    relations: Relation[];
    createdAt?: string;
    lastVerifiedAt?: string;
    origin?: Origin;
    sources: { type: "file" | "adr" | "pull-request" | "url"; reference: string }[];
}

export interface Note extends Metadata {
    owner: string;
    body: string;
}

export function changeStatus(note: Note, status: Note["status"]): Note {
    if (note.status === "archived" && status === "stale") {
        throw new Error("Restore archived notes before marking them stale");
    }
    return { ...note, status };
}
