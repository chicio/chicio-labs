import type { InstructionRenderer } from "../../../domain/ports/instruction-renderer.ts";
import type { Rule } from "../../../domain/models/rule.ts";

export const agentsMarkdown: InstructionRenderer = (template, rules) => ({
    path: "AGENTS.md",
    content:
        "<!-- Generated from packages/agent-tooling/instructions/AGENTS.template.md. Run npm run agents:generate after editing the source. -->\n\n" +
        insertRuleIndex(template, rules),
});

export function insertRuleIndex(template: string, rules: readonly Rule[]): string {
    const marker = "<!-- rule-index -->";
    if (template.split(marker).length !== 2) {
        throw new Error("Expected one rule-index marker in AGENTS.template.md");
    }
    const index = rules.map(({ name, paths }) => {
        const scope = paths.length ? paths.map((pattern) => `\`${pattern}\``).join(", ") : "always";
        return `- \`${name}\` — ${scope}`;
    });
    return template.replace(marker, () => index.join("\n"));
}
