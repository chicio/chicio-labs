import { KnowledgeGraph } from "../domain/knowledge-graph.ts";
import { changeStatus, type Note } from "../domain/knowledge-note.ts";
import { retrieve, type Query, type LexicalSearch } from "../domain/knowledge-retrieval.ts";

export interface NoteStore {
    owners: ReadonlySet<string>;
    read(): Note[];
    save(note: Note, existing?: Note): void;
}

export class KnowledgeLibrary {
    private readonly store: NoteStore;
    private readonly index: (notes: Note[]) => LexicalSearch;
    private current: Note[];
    private currentGraph: KnowledgeGraph;

    constructor(store: NoteStore, index: (notes: Note[]) => LexicalSearch) {
        this.store = store;
        this.index = index;
        this.current = store.read();
        this.currentGraph = new KnowledgeGraph(this.current, store.owners);
    }

    get notes() {
        return this.current;
    }

    get graph() {
        return this.currentGraph;
    }

    get(id: string) {
        const note = this.graph.lookup(id);
        if (!note) {
            throw new Error("Unknown note " + id);
        }
        return note;
    }

    search(query: Query) {
        return retrieve(this.graph, this.index(this.notes), query);
    }

    create(note: Note) {
        if (this.graph.lookup(note.id)) {
            throw new Error("Expected new ID");
        }
        return this.persist(note);
    }

    update(note: Note) {
        const existing = this.get(note.id);
        changeStatus(existing, note.status);
        return this.persist(note, existing);
    }

    private persist(note: Note, existing?: Note) {
        const next = [...this.notes.filter((x) => x.id !== note.id), note];
        const graph = new KnowledgeGraph(next, this.store.owners);
        this.store.save(note, existing);
        this.current = next;
        this.currentGraph = graph;
        return note.id;
    }
}
