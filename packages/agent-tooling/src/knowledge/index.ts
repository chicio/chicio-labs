import { workflowCandidates } from "./infrastructure/workflow-candidates.ts";
import { evaluateShared } from "./evaluation.ts";
import { FileSystemKnowledgeInbox } from "./infrastructure/inbox.ts";
import { maintenance } from "./infrastructure/maintenance.ts";
import { posts } from "./infrastructure/posts.ts";
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createKnowledge, preferredKinds } from "./composition-root.ts";
import { fromKnowledgeNote, newKnowledgeNote } from "./infrastructure/markdown.ts";

const root = resolve(import.meta.dirname, "../../../..");
const [command, ...args] = process.argv.slice(2);

function run() {
    if (command === "posts") {
        return posts(root);
    }
    if (command === "collect" || command === "enqueue-workflow") {
        const input = JSON.parse(readFileSync(0, "utf8"));
        return new FileSystemKnowledgeInbox(root).collect(command === "collect" ? input : workflowCandidates(input));
    }
    if (command === "enqueue") {
        return new FileSystemKnowledgeInbox(root).enqueue(JSON.parse(readFileSync(0, "utf8")));
    }
    if (command === "pending") {
        return new FileSystemKnowledgeInbox(root).pending();
    }
    if (command === "acknowledge") {
        return new FileSystemKnowledgeInbox(root).acknowledge(args[0]);
    }
    const db = createKnowledge(root);
    const id = args[0];
    switch (command) {
        case "eval":
            return evaluateShared(db.notes);
        case "search": {
            const { values, positionals } = parseArgs({
                args,
                allowPositionals: true,
                options: {
                    owner: { type: "string" },
                    role: { type: "string" },
                    file: { type: "string" },
                    history: { type: "boolean" },
                    limit: { type: "string" },
                },
            });
            return db.search({
                owner: values.owner,
                file: values.file,
                history: values.history,
                preferredKinds: preferredKinds(values.role),
                text: positionals.join(" "),
                limit: values.limit === undefined ? undefined : Number(values.limit),
            });
        }
        case "maintenance":
            return maintenance(root, db.notes);
        case "validate":
            return { notes: db.notes.length, valid: true };
        case "read":
            return db.get(id);
        case "related":
            db.get(id);
            return db.graph.related(id);
        case "create":
        case "update": {
            const input = JSON.parse(readFileSync(0, "utf8"));
            return {
                id: command === "create" ? db.create(newKnowledgeNote(input)) : db.update(fromKnowledgeNote(input)),
            };
        }
        default:
            throw new Error(
                "Expected search, validate, read, related, create, update, posts, eval, maintenance, collect, enqueue, enqueue-workflow, pending or acknowledge",
            );
    }
}

try {
    console.log(JSON.stringify(run(), null, 2));
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
