import { randomUUIDv7 } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { checked } from "./workspaces.ts";
import { origin } from "./schema.ts";
import { checkContent } from "./markdown.ts";

const text = z.string().trim().min(1).max(8192);
const batch = z.array(z.strictObject({ observation: text, evidence: text, origin: origin.optional() })).min(1);

export function inbox(root: string) {
    const directory = checked(root, join(root, "packages/agent-tooling/.cache/knowledge/inbox"));
    function file(id: string) {
        return checked(root, join(directory, z.uuidv7().parse(id) + ".json"));
    }

    function enqueue(input: unknown) {
        const candidates = batch.parse(input);
        const data = JSON.stringify(candidates);
        checkContent(data);
        const id = randomUUIDv7();
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        writeFileSync(file(id), data, { flag: "wx", mode: 0o600 });
        return { id, count: candidates.length };
    }

    function pending() {
        if (!existsSync(directory)) {
            return [];
        }
        return readdirSync(directory)
            .filter((name) => name.endsWith(".json"))
            .sort()
            .map((name) => {
                const id = name.slice(0, -5);
                return { id, candidates: batch.parse(JSON.parse(readFileSync(file(id), "utf8"))) };
            });
    }

    function acknowledge(id: string) {
        unlinkSync(file(id));
        return { acknowledged: id };
    }
    return { enqueue, pending, acknowledge };
}
