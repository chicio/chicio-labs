import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function definitions(root: string, responseInstructions: string) {
    const directory = join(root, "packages/agent-tooling/agents");
    const read = (name: string, file: string) => readFileSync(join(directory, name, file), "utf8");
    const agents = readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ name }) => {
            if (!/^[a-z][a-z0-9-]*$/.test(name)) {
                throw new Error("Invalid role name " + name);
            }
            return {
                name,
                instructions: read(name, "instructions.md").replace(
                    "<!-- candidate-response -->",
                    () => responseInstructions,
                ),
            };
        });
    return { agents, read };
}
