import type { RuleDistributor } from "../../../domain/ports/rule-distributor.ts";

export const claudeRules: RuleDistributor = (rules) =>
    rules.map(({ name, body }) => ({
        path: ".claude/rules/" + name,
        content: body
            .replaceAll("](../../../", "](../../")
            .replaceAll("packages/agent-tooling/rules/", ".claude/rules/"),
    }));
