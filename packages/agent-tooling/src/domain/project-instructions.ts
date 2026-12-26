export function templatePath(file: string): string {
    return "packages/agent-tooling/templates/" + file.replace(".md", ".template.md");
}

export function renderInstructions(path: string, body: string, prefix = "") {
    const header = `<!-- Generated from ${templatePath(path)}. Run npm run agents:generate after editing the source. -->`;
    return { path, content: `${prefix}${header}\n\n${body}` };
}
