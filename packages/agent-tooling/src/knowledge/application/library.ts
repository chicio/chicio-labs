import { knowledgeGraph } from "../domain/graph.ts";
import type { Note } from "../domain/note.ts";
import { changeStatus } from "../domain/note.ts";

export interface NoteStore {
    owners: ReadonlySet<string>;
    read(): Note[];
    save(note: Note, existing?: Note): void;
}

export function library(store: NoteStore) {
    const notes = store.read();
    const graph = knowledgeGraph(notes, store.owners);
    function get(id: string) {
        const note = graph.lookup(id);
        if (!note) {
            throw new Error("Unknown note " + id);
        }
        return note;
    }

    function save(note: Note, update: boolean) {
        const current = graph.lookup(note.id);
        if (update !== Boolean(current)) {
            throw new Error("Expected " + (update ? "existing" : "new") + " ID");
        }
        if (current) {
            changeStatus(current, note.status);
        }
        knowledgeGraph([...notes.filter((x) => x.id !== note.id), note], store.owners);
        store.save(note, current);
        return note.id;
    }
    return { notes, graph, get, save };
}
