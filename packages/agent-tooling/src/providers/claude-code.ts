import type { Rule } from "../domain/shared-guidance.ts";
import type { RuleRenderer, TemplateReader } from "../application/shared-guidance.ts";
import { renderInstructions } from "../domain/project-instructions.ts";

export function claudeRules(read: TemplateReader): RuleRenderer {
    return (rules) => [
        renderInstructions("CLAUDE.md", read("CLAUDE.md"), "@AGENTS.md\n\n"),
        ...rules.map((rule) => ({ path: ".claude/rules/" + rule.name, content: claudeRule(rule) })),
    ];
}

export function claudeRule({ name, body }: Rule): string {
    const header = `<!-- Generated from packages/agent-tooling/rules/${name} -->`;
    const content = body
        .replaceAll("](../../../", "](../../")
        .replaceAll("packages/agent-tooling/rules/", ".claude/rules/");
    return content.trimEnd() + "\n\n" + header + "\n";
}
