import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomUUID, randomUUIDv7 } from "node:crypto";
import { parse, stringify } from "yaml";
import { z } from "zod";
import type { NoteStore } from "../application/library.ts";
import type { Note } from "../domain/note.ts";
import { metadata } from "./schema.ts";
import { checked, workspaceDirectories } from "./workspaces.ts";

export function checkContent(text: string) {
    if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:ghp_|github_pat_|sk-)[\w-]{25,}/.test(text)) {
        throw new Error("Possible secret in note");
    }
}

export function fromInput(input: unknown, create: boolean): Note {
    const { owner, body, ...fields } = z
        .looseObject({ owner: z.string().min(1), body: z.string().trim().min(1) })
        .parse(input);
    checkContent(JSON.stringify(input));
    const defaults = create
        ? { id: randomUUIDv7(), createdAt: new Date().toISOString().slice(0, 10), schemaVersion: 1, status: "active" }
        : {};
    return { ...metadata.parse({ ...defaults, ...fields }), owner, body };
}

export function parseNote(raw: string, owner: string) {
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/.exec(raw);
    if (!match) {
        throw new Error("Invalid Markdown frontmatter");
    }
    checkContent(raw);
    return fromInput({ ...metadata.parse(parse(match[1])), owner, body: match[2] }, false);
}

export function markdownStore(root: string): NoteStore {
    const directories = workspaceDirectories(root);
    const files = new Map<string, string>();
    function read() {
        const result: Note[] = [];
        for (const [owner, path] of directories) {
            if (!existsSync(checked(root, path))) {
                continue;
            }
            for (const name of readdirSync(path).sort()) {
                if (!name.endsWith(".md")) {
                    continue;
                }
                const file = checked(root, join(path, name));
                try {
                    const note = parseNote(readFileSync(file, "utf8"), owner);
                    files.set(note.id, file);
                    result.push(note);
                } catch (error) {
                    throw new Error(file + ": " + String(error));
                }
            }
        }
        return result;
    }

    function save({ owner, body, ...fields }: Note, existing?: Note) {
        const dir = checked(root, directories.get(owner)!);
        if (existing && existing.owner !== owner) {
            throw new Error("Move the Markdown file in Git to change ownership");
        }
        const slug = fields.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .slice(0, 60);
        const file = checked(root, files.get(fields.id) ?? join(dir, slug + "-" + fields.id + ".md"));
        const raw = "---\n" + stringify(fields, { lineWidth: 0 }) + "---\n\n" + body.trim() + "\n";
        parseNote(raw, owner);
        mkdirSync(dir, { recursive: true });
        if (existing) {
            const temp = file + "." + randomUUID();
            writeFileSync(temp, raw, { flag: "wx" });
            renameSync(temp, file);
        } else {
            writeFileSync(file, raw, { flag: "wx" });
        }
    }
    return { owners: new Set(directories.keys()), read, save };
}
