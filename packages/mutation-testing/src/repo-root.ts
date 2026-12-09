import path from "node:path";

export interface ManifestReader {
    /** The text of a file, or `undefined` when it does not exist. */
    read: (filePath: string) => string | undefined;
}

/** Walks up from `start` to the first directory whose package.json declares workspaces. */
export const findRepoRoot = (start: string, files: ManifestReader): string => {
    let directory = path.resolve(start);

    for (;;) {
        const manifest = files.read(path.join(directory, "package.json"));

        if (manifest !== undefined && "workspaces" in JSON.parse(manifest)) {
            return directory;
        }

        const parent = path.dirname(directory);

        if (parent === directory) {
            throw new Error(`No repository root (a package.json with workspaces) found above ${start}`);
        }

        directory = parent;
    }
};
