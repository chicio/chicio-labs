import type { Note, Relation } from "./note.ts";

export function knowledgeGraph(notes: readonly Note[], owners: ReadonlySet<string>) {
    const byId = new Map<string, Note>();
    const redirects = new Map<string, string>();
    const links = new Map<string, Set<string>>();
    const prerequisites = new Map<string, string[]>();

    for (const note of notes) {
        if (byId.has(note.id)) {
            throw new Error("Duplicate ID " + note.id);
        }
        if (!owners.has(note.owner) || note["applies-to"].some((owner) => owner === note.owner || !owners.has(owner))) {
            throw new Error("Invalid scope for " + note.id);
        }
        if (note.createdAt && note.lastVerifiedAt && note.createdAt > note.lastVerifiedAt) {
            throw new Error("Verification predates creation " + note.id);
        }
        byId.set(note.id, note);
        links.set(note.id, new Set());
    }

    function redirect(from: string, to: string) {
        if (redirects.has(from)) {
            throw new Error("Ambiguous canonical note " + from);
        }
        redirects.set(from, to);
    }

    function connect(id: string, { type, target }: Relation) {
        if (!byId.has(target) || id === target) {
            throw new Error("Invalid relation from " + id + " to " + target);
        }
        links.get(id)?.add(target);
        links.get(target)?.add(id);
        if (type === "duplicate-of") {
            redirect(id, target);
        }
        if (type === "supersedes") {
            redirect(target, id);
        }
        if (type === "depends-on" || type === "extends") {
            prerequisites.set(id, [...(prerequisites.get(id) ?? []), target]);
        }
    }

    for (const note of notes) {
        const seen = new Set<string>();
        for (const relation of note.relations) {
            const key = relation.type + ":" + relation.target;
            if (seen.has(key)) {
                throw new Error("Repeated relation " + key);
            }
            seen.add(key);
            connect(note.id, relation);
        }
    }

    function canonical(id: string) {
        const visited = new Set<string>();
        while (redirects.has(id)) {
            if (visited.has(id)) {
                throw new Error("Canonical cycle " + id);
            }
            visited.add(id);
            id = redirects.get(id)!;
        }
        return id;
    }

    const done = new Set<string>();
    const active = new Set<string>();
    function visit(id: string) {
        if (active.has(id)) {
            throw new Error("Dependency cycle " + id);
        }
        if (done.has(id)) {
            return;
        }
        active.add(id);
        for (const target of prerequisites.get(id) ?? []) {
            visit(canonical(target));
        }
        active.delete(id);
        done.add(id);
    }

    for (const id of byId.keys()) {
        visit(canonical(id));
    }
    return {
        canonical,
        lookup: (id: string) => byId.get(id),
        related: (id: string) => [...(links.get(id) ?? [])].sort(),
    };
}
