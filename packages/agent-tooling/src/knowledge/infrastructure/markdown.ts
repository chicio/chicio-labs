import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomUUID, randomUUIDv7 } from "node:crypto";
import { parse, stringify } from "yaml";
import { z } from "zod";
import type { NoteStore } from "../application/library.ts";
import type { Note } from "../domain/knowledge-note.ts";
import { metadata } from "./schema.ts";
import { checked, workspaceDirectories } from "./workspaces.ts";

import { checkContent } from "./sensitive-content.ts";

export function newKnowledgeNote(input: unknown): Note {
    const fields = z.looseObject({}).parse(input);
    return fromKnowledgeNote({
        id: randomUUIDv7(),
        createdAt: new Date().toISOString().slice(0, 10),
        schemaVersion: 1,
        status: "active",
        ...fields,
    });
}

export function fromKnowledgeNote(input: unknown): Note {
    const { owner, body, ...fields } = z
        .looseObject({ owner: z.string().min(1), body: z.string().trim().min(1) })
        .parse(input);
    checkContent(JSON.stringify(input));
    return { ...metadata.parse(fields), owner, body };
}

export function parseNote(raw: string, owner: string) {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/.exec(raw);
    if (!match) {
        throw new Error("Invalid Markdown frontmatter");
    }
    checkContent(raw);
    return fromKnowledgeNote({ ...metadata.parse(parse(match[1])), owner, body: match[2] });
}

export class MarkdownKnowledgeNoteStore implements NoteStore {
    private readonly directories: Map<string, string>;
    private readonly files = new Map<string, string>();
    private readonly root: string;
    readonly owners: ReadonlySet<string>;

    constructor(root: string) {
        this.root = root;
        this.directories = workspaceDirectories(root);
        this.owners = new Set(this.directories.keys());
    }

    read() {
        const result: Note[] = [];
        for (const [owner, path] of this.directories) {
            if (!existsSync(checked(this.root, path))) {
                continue;
            }
            for (const name of readdirSync(path).sort()) {
                if (!name.endsWith(".md")) {
                    continue;
                }
                const file = checked(this.root, join(path, name));
                try {
                    const note = parseNote(readFileSync(file, "utf8"), owner);
                    this.files.set(note.id, file);
                    result.push(note);
                } catch (error) {
                    throw new Error(file + ": " + String(error));
                }
            }
        }
        return result;
    }

    save({ owner, body, ...fields }: Note, existing?: Note) {
        const dir = checked(this.root, this.directories.get(owner)!);
        if (existing && existing.owner !== owner) {
            throw new Error("Move the Markdown file in Git to change ownership");
        }
        const slug = fields.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .slice(0, 60);
        const file = checked(this.root, this.files.get(fields.id) ?? join(dir, slug + "-" + fields.id + ".md"));
        const raw = "---\n" + stringify(fields, { lineWidth: 0 }) + "---\n\n" + body.trim() + "\n";
        parseNote(raw, owner);
        mkdirSync(dir, { recursive: true });
        if (existing) {
            const temp = file + "." + randomUUID();
            writeFileSync(temp, raw, { flag: "wx" });
            renameSync(temp, file);
        } else {
            writeFileSync(file, raw, { flag: "wx" });
            this.files.set(fields.id, file);
        }
    }
}
