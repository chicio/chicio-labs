import { globSync, readFileSync, existsSync, lstatSync } from "node:fs";
import { join, relative, resolve, isAbsolute } from "node:path";

export function checked(root: string, path: string) {
    const rel = relative(root, path);
    if (rel.startsWith("..") || isAbsolute(rel)) {
        throw new Error("Outside repository");
    }
    let current = root;
    for (const part of rel.split("/")) {
        current = join(current, part);
        if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
            throw new Error("Unexpected symlink " + current);
        }
    }
    return path;
}

export function workspaceDirectories(root: string) {
    const directories = new Map([["root", join(root, "docs/knowledge")]]);
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    for (const path of globSync(manifest.workspaces ?? [], { cwd: root }).sort()) {
        const folder = checked(root, resolve(root, path));
        const file = checked(root, join(folder, "package.json"));
        if (!existsSync(file)) {
            continue;
        }
        const { name } = JSON.parse(readFileSync(file, "utf8"));
        if (typeof name !== "string" || !name || directories.has(name)) {
            throw new Error("Invalid workspace " + path);
        }
        directories.set(name, join(folder, "docs/knowledge"));
    }
    return directories;
}
