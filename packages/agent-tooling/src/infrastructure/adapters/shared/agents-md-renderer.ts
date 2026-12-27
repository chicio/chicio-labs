import type { InstructionRenderer } from "../../../domain/ports/instruction-renderer.ts";

export const agentsMarkdown: InstructionRenderer = (template) => ({
    path: "AGENTS.md",
    content:
        "<!-- Generated from packages/agent-tooling/instructions/AGENTS.template.md. Run npm run agents:generate after editing the source. -->\n\n" +
        template,
});
