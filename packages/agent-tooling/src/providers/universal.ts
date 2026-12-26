import type { Rule } from "../domain/shared-guidance.ts";
import type { RuleRenderer, TemplateReader } from "../application/shared-guidance.ts";
import { renderInstructions } from "../domain/project-instructions.ts";

export function universalRules(read: TemplateReader): RuleRenderer {
    return (rules) => [renderInstructions("AGENTS.md", insertRuleIndex(read("AGENTS.md"), rules))];
}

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
