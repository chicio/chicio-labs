import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createKnowledge } from "./composition-root.ts";
import { fromInput } from "./infrastructure/markdown.ts";

const root = resolve(import.meta.dirname, "../../../..");
const [command, ...args] = process.argv.slice(2);

function run() {
    const db = createKnowledge(root);
    const id = args[0];
    switch (command) {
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
            throw new Error("Expected validate, read, related, create or update");
    }
}

try {
    console.log(JSON.stringify(run(), null, 2));
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}
