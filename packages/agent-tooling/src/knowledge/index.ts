import { migrationPreview } from "./migration-command.ts";
import { inbox } from "./infrastructure/inbox.ts";
import { maintenance } from "./infrastructure/maintenance.ts";
import { legacyCommand } from "./legacy-commands.ts";
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createKnowledge } from "./composition-root.ts";
import { fromInput } from "./infrastructure/markdown.ts";

const root = resolve(import.meta.dirname, "../../../..");
const [command, ...args] = process.argv.slice(2);

function run() {
    if (command === "migration-preview") {
        return migrationPreview(root);
    }
    if (command === "enqueue") {
        return inbox(root).enqueue(JSON.parse(readFileSync(0, "utf8")));
    }
    if (command === "pending") {
        return inbox(root).pending();
    }
    if (command === "acknowledge") {
        return inbox(root).acknowledge(args[0]);
    }
    const db = createKnowledge(root);
    const id = args[0];
    switch (command) {
        case "inventory":
        case "legacy-search":
        case "legacy-read":
        case "eval":
            return legacyCommand(root, command, args);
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
                ...values,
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
            return { id: db.save(fromInput(input, command === "create"), command === "update") };
        }
        default:
            throw new Error("Expected search, validate, read, related, create or update");
    }
}

try {
    console.log(JSON.stringify(run(), null, 2));
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
