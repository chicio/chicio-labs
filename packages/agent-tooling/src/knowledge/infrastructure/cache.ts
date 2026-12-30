import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { buildIndex, type Index } from "./bm25.ts";
import type { Note } from "../domain/knowledge-note.ts";
import { checked } from "./workspaces.ts";

function digest(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export interface KnowledgeIndexCache {
    load(key: string): Index | undefined;
    store(key: string, index: Index): "saved" | "read-only";
}

function readOnly(error: unknown) {
    return error instanceof Error && "code" in error && ["EROFS", "EACCES", "EPERM"].includes(String(error.code));
}

export class FileSystemKnowledgeIndexCache implements KnowledgeIndexCache {
    private readonly root: string;

    constructor(root: string) {
        this.root = root;
    }

    private get file() {
        return checked(this.root, join(this.root, "packages/agent-tooling/.cache/knowledge/bm25.json"));
    }

    load(key: string): Index | undefined {
        try {
            const cache = JSON.parse(readFileSync(this.file, "utf8"));
            if (
                cache?.key !== key ||
                !cache.index?.lengths ||
                !cache.index.postings ||
                cache.checksum !== digest(cache.index)
            ) {
                return undefined;
            }
            return cache.index;
        } catch (error) {
            if (
                error instanceof SyntaxError ||
                readOnly(error) ||
                (error instanceof Error && "code" in error && error.code === "ENOENT")
            ) {
                return undefined;
            }
            throw error;
        }
    }

    store(key: string, index: Index) {
        const file = this.file;
        const tmp = file + randomUUID();
        let created = false;
        try {
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(tmp, JSON.stringify({ key, index, checksum: digest(index) }), { flag: "wx", mode: 0o600 });
            created = true;
            renameSync(tmp, file);
            return "saved" as const;
        } catch (error) {
            if (created) {
                rmSync(tmp, { force: true });
            }
            if (readOnly(error)) {
                return "read-only" as const;
            }
            throw error;
        }
    }
}

export function cachedIndex(cache: KnowledgeIndexCache, notes: Note[]) {
    const key = digest([1, notes]);
    const hit = cache.load(key);
    if (hit) {
        return hit;
    }
    const index = buildIndex(notes);
    cache.store(key, index);
    return index;
}
