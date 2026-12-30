import { existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import type { Note } from "../domain/knowledge-note.ts";
import { checked } from "./workspaces.ts";

export function maintenance(root: string, notes: Note[]) {
    const findings: { id: string; reason: string }[] = [];
    for (const note of notes) {
        if (note.status === "stale") {
            findings.push({ id: note.id, reason: "pending review" });
        }
        for (const source of note.sources) {
            if (source.type !== "file" && source.type !== "adr") {
                continue;
            }
            const path = source.reference;
            if (!existsSync(checked(root, join(root, path)))) {
                findings.push({ id: note.id, reason: "Missing " + path });
            } else if (note.lastVerifiedAt) {
                const date = execFileSync("git", ["--literal-pathspecs", "log", "-1", "--format=%cs", "--", path], {
                    cwd: root,
                    encoding: "utf8",
                }).trim();
                if (date > note.lastVerifiedAt) {
                    findings.push({ id: note.id, reason: "Changed " + path });
                }
            }
        }
    }
    return findings;
}
