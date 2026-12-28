import { readFileSync } from "node:fs";
import { z } from "zod";
import type { Note } from "../domain/note.ts";
import { legacyInventory } from "./legacy.ts";
import { metadata } from "./schema.ts";
import { fromInput } from "./markdown.ts";
import { knowledgeGraph } from "../domain/graph.ts";
import { workspaceDirectories } from "./workspaces.ts";

const row = z.object({
    source: z.string(),
    hash: z.string(),
    indexed: z.boolean(),
    frontmatter: z.boolean(),
    reason: z.string().optional(),
});
const entry = z.discriminatedUnion("outcome", [
    row.extend({ outcome: z.literal("native"), reason: z.string().min(1) }),
    row.extend({
        outcome: z.enum(["active", "archived", "stale", "duplicate"]),
        owner: z.string(),
        target: z.uuidv7(),
        type: z.string(),
        topics: z.array(z.string()).optional(),
        "applies-to": z.array(z.string()).optional(),
        relations: z.array(z.object({ type: z.string(), target: z.string() })).optional(),
        summary: z.string().optional(),
    }),
]);

export function migrationPlan() {
    return z
        .array(entry)
        .parse(JSON.parse(readFileSync(new URL("../../../docs/knowledge-migration.json", import.meta.url), "utf8")));
}

function sanitize(text: string) {
    return text
        .replace(/\/Users\/[^/\s]+\/Code\/Fabrizio\/chicio-labs/g, "<repository>")
        .replace(/\/Users\/[a-zA-Z0-9._-]+/g, "<home>");
}

export function previewMigration(root: string) {
    const inventory = new Map(legacyInventory(root).map((item) => [item.source, item]));
    const notes: Note[] = [];
    const plan = migrationPlan();
    for (const item of plan) {
        const original = inventory.get(item.source);
        if (!original || original.hash !== item.hash) {
            throw new Error("Missing, duplicate or changed legacy source " + item.source);
        }
        inventory.delete(item.source);
        if (item.outcome === "native") {
            continue;
        }
        const note = original.note;
        const fields = metadata.parse({
            ...noteMetadata(note),
            id: item.target,
            status: item.outcome === "duplicate" ? "active" : item.outcome,
            type: item.type,
            topics: item.topics,
            relations: item.relations,
            "applies-to": item["applies-to"],
            summary: sanitize(item.summary ?? note.summary),
        });
        notes.push(fromInput({ ...fields, body: sanitize(note.body), owner: item.owner }, false));
    }
    if (inventory.size) {
        throw new Error("Unclassified legacy sources: " + [...inventory.keys()].join(", "));
    }
    knowledgeGraph(notes, new Set(workspaceDirectories(root).keys()));
    return { notes, plan };
}

function noteMetadata(note: Note) {
    return { schemaVersion: 1, title: sanitize(note.title), origin: note.origin };
}
