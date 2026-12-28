import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import type { Note } from "../domain/note.ts";
import { checked } from "./workspaces.ts";

export function legacyInventory(root: string) {
    const directory = checked(root, join(root, ".claude/agent-memory"));
    return readdirSync(directory, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap(({ name }) => {
            const folder = join(directory, name);
            const index = readFileSync(checked(root, join(folder, "MEMORY.md")), "utf8");
            return readdirSync(folder)
                .sort()
                .filter((file) => file.endsWith(".md") && file !== "MEMORY.md")
                .map((file) => {
                    const raw = readFileSync(checked(root, join(folder, file)), "utf8");
                    const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(raw);
                    // Legacy prose sometimes contains unquoted YAML colons. Keep the original file untouched.
                    const fields = {
                        name: front?.[1].match(/^name: *(.*)$/m)?.[1],
                        description: front?.[1].match(/^description: *(.*)$/m)?.[1],
                    };
                    const body = raw.slice(front?.[0].length ?? 0).trim();
                    const id = name + "/" + file;
                    const note: Note = {
                        id,
                        owner: "root",
                        schemaVersion: 1,
                        body,
                        title: fields.name ?? file,
                        summary: fields.description ?? body.split("\n")[0],
                        origin: { agent: name, harness: "claude-code" },
                        type: "lesson",
                        status: "active",
                        topics: [],
                        relations: [],
                        "applies-to": [],
                        sources: [],
                    };
                    return {
                        source: id,
                        hash: createHash("sha256").update(raw).digest("hex"),
                        indexed: index.includes("](" + file + ")"),
                        frontmatter: Boolean(front),
                        note,
                    };
                });
        });
}
