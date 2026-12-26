export type InstructionFile = "AGENTS.md" | "CLAUDE.md";

export interface GeneratedInstruction {
    file: InstructionFile;
    content: string;
}

export function templatePath(file: InstructionFile): string {
    return "packages/agent-tooling/templates/" + file.replace(".md", ".template.md");
}

export function renderInstructions(file: InstructionFile, body: string): GeneratedInstruction {
    const header = `<!-- Generated from ${templatePath(file)}. Run npm run agents:generate after editing the source. -->`;
    const sharedImport = file === "CLAUDE.md" ? "@AGENTS.md\n\n" : "";
    return { file, content: `${sharedImport}${header}\n\n${body}` };
}
