import { createHash, randomUUIDv7 } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { checked } from "./workspaces.ts";
import { uniqueCandidates, type KnowledgeCandidate } from "../domain/knowledge-candidate.ts";
import { candidate, workflowResult } from "./schema.ts";
import { checkContent } from "./sensitive-content.ts";

const batch = z.array(candidate).min(1);
const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const batchId = z.union([z.uuidv7(), fingerprint]);

export class FileSystemKnowledgeInbox {
    private readonly root: string;
    private readonly directory: string;

    constructor(root: string) {
        this.root = root;
        this.directory = checked(root, join(root, "packages/agent-tooling/.cache/knowledge/inbox"));
    }

    private file(id: string) {
        return checked(this.root, join(this.directory, batchId.parse(id) + ".json"));
    }

    enqueue(input: unknown) {
        return this.save(batch.parse(input), randomUUIDv7());
    }

    enqueueWorkflow(input: unknown) {
        const { units, integration } = workflowResult.parse(input);
        const candidates = uniqueCandidates(
            [...units, integration].flatMap((record) => record?.knowledgeCandidates ?? []),
        );
        if (!candidates.length) {
            return { count: 0 };
        }
        const id = createHash("sha256").update(JSON.stringify(candidates)).digest("hex");
        if (existsSync(this.file(id) + ".done")) {
            return { acknowledged: id, count: 0 };
        }
        try {
            return this.save(candidates, id);
        } catch (error) {
            if (
                (error as NodeJS.ErrnoException).code !== "EEXIST" ||
                readFileSync(this.file(id), "utf8") !== JSON.stringify(candidates)
            ) {
                throw error;
            }
            return { id, count: candidates.length, pending: true };
        }
    }

    private save(candidates: KnowledgeCandidate[], id: string) {
        const data = JSON.stringify(candidates);
        checkContent(data);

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
        const file = this.file(id);
        if (fingerprint.safeParse(id).success) {
            readFileSync(file);
            writeFileSync(checked(this.root, file + ".done"), "", { flag: "a", mode: 0o600 });
        }
        unlinkSync(file);
        return { acknowledged: id };
    }
}
