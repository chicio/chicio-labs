import type { Note, Relation } from "./knowledge-note.ts";

export class KnowledgeGraph {
    private readonly byId = new Map<string, Note>();
    private readonly redirects = new Map<string, string>();
    private readonly links = new Map<string, Set<string>>();
    private readonly prerequisites = new Map<string, string[]>();

    constructor(notes: readonly Note[], owners: ReadonlySet<string>) {
        for (const note of notes) {
            if (this.byId.has(note.id)) {
                throw new Error("Duplicate ID " + note.id);
            }
            if (!owners.has(note.owner) || note.appliesTo.some((owner) => owner === note.owner || !owners.has(owner))) {
                throw new Error("Invalid scope for " + note.id);
            }
            if (note.createdAt && note.lastVerifiedAt && note.createdAt > note.lastVerifiedAt) {
                throw new Error("Verification predates creation " + note.id);
            }
            this.byId.set(note.id, note);
            this.links.set(note.id, new Set());
        }

        for (const note of notes) {
            const seen = new Set<string>();
            for (const relation of note.relations) {
                const key = relation.type + ":" + relation.target;
                if (seen.has(key)) {
                    throw new Error("Repeated relation " + key);
                }
                seen.add(key);
                this.connect(note.id, relation);
            }
        }

        for (const id of this.byId.keys()) {
            this.visit(this.canonical(id));
        }
    }

    lookup(id: string) {
        return this.byId.get(id);
    }

    related(id: string) {
        return [...(this.links.get(id) ?? [])].sort();
    }

    private redirect(from: string, to: string) {
        if (this.redirects.has(from)) {
            throw new Error("Ambiguous canonical note " + from);
        }
        this.redirects.set(from, to);
    }

    private connect(id: string, { type, target }: Relation) {
        if (!this.byId.has(target) || id === target) {
            throw new Error("Invalid relation from " + id + " to " + target);
        }
        this.links.get(id)?.add(target);
        this.links.get(target)?.add(id);
        if (type === "duplicate-of") {
            this.redirect(id, target);
        }
        if (type === "supersedes") {
            this.redirect(target, id);
        }
        if (type === "depends-on" || type === "extends") {
            this.prerequisites.set(id, [...(this.prerequisites.get(id) ?? []), target]);
        }
    }

    canonical(id: string) {
        const visited = new Set<string>();
        while (this.redirects.has(id)) {
            if (visited.has(id)) {
                throw new Error("Canonical cycle " + id);
            }
            visited.add(id);
            id = this.redirects.get(id)!;
        }
        return id;
    }

    private readonly done = new Set<string>();
    private readonly active = new Set<string>();
    private visit(id: string) {
        if (this.active.has(id)) {
            throw new Error("Dependency cycle " + id);
        }
        if (this.done.has(id)) {
            return;
        }
        this.active.add(id);
        for (const target of this.prerequisites.get(id) ?? []) {
            this.visit(this.canonical(target));
        }
        this.active.delete(id);
        this.done.add(id);
    }
}
