import { resolve } from "node:path";
import { createAgentTooling } from "./generation/composition-root.ts";

const check = process.argv[2] === "--check";

if (process.argv.length !== (check ? 3 : 2)) {
    throw new Error("Expected no arguments or --check");
}

const tooling = createAgentTooling(resolve(import.meta.dirname, "../../.."));

if (check) {
    const changes = tooling.check();
    if (changes.length) {
        console.error("Run npm run agents:generate to update " + changes.map((file) => file.path).join(", "));
        process.exitCode = 1;
    }
} else {
    tooling.generate();
}
