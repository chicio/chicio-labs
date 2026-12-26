import { renderInstructions, type InstructionFile, type GeneratedInstruction } from "../domain/project-instructions.ts";

export interface InstructionReader {
    readTemplate(file: InstructionFile): string;
    readOutput(file: InstructionFile): string | undefined;
}

export interface InstructionStore extends InstructionReader {
    writeOutput(output: GeneratedInstruction): void;
}

function changes(reader: InstructionReader) {
    return (["AGENTS.md", "CLAUDE.md"] as const)
        .map((file) => renderInstructions(file, reader.readTemplate(file)))
        .filter((output) => reader.readOutput(output.file) !== output.content);
}

export function checkProjectInstructions(reader: InstructionReader) {
    return changes(reader).map((output) => output.file);
}

export function generateProjectInstructions(store: InstructionStore) {
    for (const output of changes(store)) {
        store.writeOutput(output);
    }
}
