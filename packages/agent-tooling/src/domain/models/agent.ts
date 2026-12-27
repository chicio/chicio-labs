export interface Agent {
    name: string;
    instructions: string;
}

export function bindInstructions(agent: Agent, bindings: Record<string, string>) {
    return agent.instructions.replace(/\{\{([a-z:-]+)\}\}(\n?)/g, (_, key: string, newline: string) => {
        const value = bindings[key];
        if (typeof value !== "string") {
            throw new Error(`Missing ${key} for ${agent.name}`);
        }
        return key.startsWith("runtime:") && value.endsWith("\n") ? value : value + newline;
    });
}
