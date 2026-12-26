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

const adaptations = new Map([
    ["grill-me", ['Call the Skill tool with "grilling".', "Follow the $grilling skill."]],
    [
        "grill-with-docs",
        [
            'Call the Skill tool twice, for "grilling" and "domain-modeling".',
            "Follow both $grilling and $domain-modeling.",
        ],
    ],
    [
        "handoff",
        [
            "naming which skills the next agent should call the Skill tool for.",
            "naming the skills the next agent should use.",
        ],
    ],
]);

export function codexSkill(name: string, source: string): string | undefined {
    const adaptation = adaptations.get(name);
    if (!adaptation) {
        if (source.includes("Skill tool")) {
            throw new Error(`Review Claude-specific invocation in ${name}`);
        }
        return undefined;
    }
    const [original, replacement] = adaptation;
    if (source.split(original).length !== 2) {
        throw new Error(`Review updated upstream instructions for ${name}`);
    }
    return source.replace(original, replacement);
}
