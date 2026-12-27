import { isExecutable } from "./is-executable.ts";
import { lstatSync, readFileSync, readdirSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import type { ArtifactStore } from "../../application/ports/artifact-store.ts";

export function artifactStore(root: string, owned: readonly string[]): ArtifactStore {
    function inspect(path: string) {
        const parts = path.split("/");
        let current = root;
        for (const part of parts) {
            if (!part || part === ".." || part === "." || part.includes("\\")) {
                throw new Error("Invalid output " + path);
            }
            current = join(current, part);
            if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
                throw new Error("Unexpected symlink " + current);
            }
        }
        return current;
    }

    return {
        differences(outputs) {
            const expected = new Set(outputs.map((output) => output.path));

            function inventory(directory: string) {
                const path = inspect(directory);
                if (!lstatSync(path, { throwIfNoEntry: false })) {
                    return;
                }
                for (const entry of readdirSync(path, { withFileTypes: true })) {
                    if (entry.name === ".local" || entry.name === ".DS_Store" || entry.name === "__pycache__") {
                        continue;
                    }
                    const relative = directory + "/" + entry.name;
                    if (entry.isDirectory()) {
                        inventory(relative);
                    } else if (!expected.has(relative)) {
                        throw new Error("Unmanaged output at " + relative + ". Review it before regenerating.");
                    }
                }
            }

            for (const directory of owned) {
                inventory(directory);
            }
            return outputs.filter(({ path, content, executable }) => {
                const file = inspect(path);
                const info = lstatSync(file, { throwIfNoEntry: false });
                if (!info) {
                    return true;
                }
                if (!info.isFile()) {
                    throw new Error("Expected file at " + path);
                }
                return (
                    !readFileSync(file).equals(Buffer.from(content)) ||
                    (executable !== undefined && isExecutable(info.mode) !== executable)
                );
            });
        },

        write({ path, content, executable }) {
            const file = inspect(path);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, content);
            if (executable !== undefined) {
                chmodSync(file, executable ? 0o755 : 0o644);
            }
        },
    };
}
