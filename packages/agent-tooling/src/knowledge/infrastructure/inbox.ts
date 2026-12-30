import { randomUUIDv7 } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { checked } from "./workspaces.ts";
import { origin } from "./schema.ts";
import { checkContent } from "./sensitive-content.ts";

const text = z.string().trim().min(1).max(8192);
const batch = z.array(z.strictObject({ observation: text, evidence: text, origin: origin.optional() })).min(1);

export class FileSystemKnowledgeInbox {
    private readonly root: string;
    private readonly directory: string;

    constructor(root: string) {
        this.root = root;
        this.directory = checked(root, join(root, "packages/agent-tooling/.cache/knowledge/inbox"));
    }

    private file(id: string) {
        return checked(this.root, join(this.directory, z.uuidv7().parse(id) + ".json"));
    }

    enqueue(input: unknown) {
        const candidates = batch.parse(input);
        const data = JSON.stringify(candidates);
        checkContent(data);
        const id = randomUUIDv7();
        mkdirSync(this.directory, { recursive: true, mode: 0o700 });
        writeFileSync(this.file(id), data, { flag: "wx", mode: 0o600 });
        return { id, count: candidates.length };
    }

    pending() {
        if (!existsSync(this.directory)) {
            return [];
        }
        return readdirSync(this.directory)
            .filter((name) => name.endsWith(".json"))
            .sort()
            .map((name) => {
                const id = name.slice(0, -5);
                return { id, candidates: batch.parse(JSON.parse(readFileSync(this.file(id), "utf8"))) };
            });
    }

    acknowledge(id: string) {
        unlinkSync(this.file(id));
        return { acknowledged: id };
    }
}
