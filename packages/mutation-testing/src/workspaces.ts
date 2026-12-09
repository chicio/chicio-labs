export interface MutationWorkspace {
    /** The repository path of the workspace. */
    directory: string;
    /** The npm package name, which Turborepo filters by. */
    name: string;
}

/** The workspaces that run Vitest and carry a `stryker.config.mjs`. */
export const MUTATION_WORKSPACES: readonly MutationWorkspace[] = [
    { directory: "apps/website", name: "website" },
    { directory: "apps/labs-hub", name: "labs-hub" },
    { directory: "packages/matrix-design-system", name: "matrix-design-system" },
    { directory: "packages/labs-catalog", name: "labs-catalog" },
];

export interface MutableSource {
    workspace: MutationWorkspace;
    /** The path relative to the workspace, which is what Stryker's `--mutate` takes. */
    path: string;
}

const SOURCE_FILE = /\.(ts|tsx)$/;
const NEVER_MUTATED = [/\.test\.[^/]+$/, /\.spec\.[^/]+$/, /\.stories\.tsx$/, /\.d\.ts$/];

/** Resolves a repository-relative path to the workspace source file it names, or `undefined` when it is not one. */
export const toMutableSource = (repoPath: string): MutableSource | undefined => {
    const workspace = MUTATION_WORKSPACES.find(({ directory }) => repoPath.startsWith(`${directory}/src/`));

    if (workspace === undefined) {
        return undefined;
    }

    const path = repoPath.slice(workspace.directory.length + 1);

    if (!SOURCE_FILE.test(path) || NEVER_MUTATED.some((pattern) => pattern.test(path))) {
        return undefined;
    }

    if (path.startsWith("src/test-utils/")) {
        return undefined;
    }

    return { workspace, path };
};
