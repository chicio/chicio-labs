import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { buildIndex, type Index } from "./bm25.ts";
import type { Note } from "../domain/note.ts";
import { checked } from "./workspaces.ts";

function digest(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function cachedIndex(root: string, notes: Note[]): Index {
    const directory = checked(root, join(root, "packages/agent-tooling/.cache/knowledge"));
    const file = checked(root, join(directory, "bm25.json"));
    const key = digest([1, notes]);
    try {
        const cache = JSON.parse(readFileSync(file, "utf8"));
        if (cache.key === key && cache.checksum === digest(cache.index)) {
            return cache.index;
        }
    } catch {
        // A cold or truncated cache can always be rebuilt from Markdown.
    }
    const index = buildIndex(notes);
    try {
        mkdirSync(directory, { recursive: true });
        const tmp = file + randomUUID();
        writeFileSync(tmp, JSON.stringify({ key, index, checksum: digest(index) }), { flag: "wx", mode: 0o600 });
        renameSync(tmp, file);
    } catch {
        // Read-only checkouts can still search in memory.
    }
    return index;
}
