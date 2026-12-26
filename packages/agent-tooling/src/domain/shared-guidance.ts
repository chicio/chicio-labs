export interface Rule {
    name: string;
    body: string;
    paths: string[];
}

export function insertRuleIndex(template: string, rules: Rule[]): string {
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

export function claudeRule({ name, body }: Rule): string {
    const header = `<!-- Generated from packages/agent-tooling/rules/${name} -->`;
    const content = body
        .replaceAll("](../../../", "](../../")
        .replaceAll("packages/agent-tooling/rules/", ".claude/rules/");
    return content.trimEnd() + "\n\n" + header + "\n";
}
