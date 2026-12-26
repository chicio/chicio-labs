import assert from "node:assert/strict";
import { test } from "node:test";
import { generateProjectInstructions } from "../src/application/project-instructions.ts";
import type { InstructionFile } from "../src/domain/project-instructions.ts";

test("only changed targets are written, even when shared guidance changes", () => {
    const outputs = new Map<InstructionFile, string>();
    const writes: InstructionFile[] = [];
    let shared = "First version";
    const store = {
        readTemplate: (file: InstructionFile) => (file === "AGENTS.md" ? shared : "Claude dispatch"),
        readOutput: (file: InstructionFile) => outputs.get(file),
        writeOutput({ file, content }: { file: InstructionFile; content: string }) {
            outputs.set(file, content);
            writes.push(file);
        },
    };
    generateProjectInstructions(store);
    generateProjectInstructions(store);
    shared = "Revised version";
    generateProjectInstructions(store);
    assert.deepEqual(writes, ["AGENTS.md", "CLAUDE.md", "AGENTS.md"]);
    assert.ok(outputs.get("AGENTS.md")?.endsWith(shared));
});
