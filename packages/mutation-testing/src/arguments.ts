import { parseTargetArgument } from "./targets";
import type { ChangedFile } from "./diff";

export type RunRequest = { kind: "changed"; base: string } | { kind: "paths"; files: ChangedFile[] };

export const USAGE =
    "usage: npm run test:mutation -- --changed <baseSha> | <path>[:<startLine>-<endLine>] [more paths]";

const REVISION = /^[A-Za-z0-9_][A-Za-z0-9_./~^@{}-]*$/;

/** Reads the command line. Throws an Error whose message is the reason when it is not one of the two forms. */
export const parseArguments = (argv: readonly string[]): RunRequest => {
    const [first, ...rest] = argv;

    if (first === undefined) {
        throw new Error(USAGE);
    }

    if (first === "--changed" || first.startsWith("--changed=")) {
        const inline = first.startsWith("--changed=") ? first.slice("--changed=".length) : undefined;
        const base = inline ?? rest[0];
        const extra = inline === undefined ? rest.slice(1) : rest;

        if (base === undefined || !REVISION.test(base) || extra.length > 0) {
            throw new Error(`--changed takes exactly one revision (${USAGE})`);
        }

        return { kind: "changed", base };
    }

    const unknown = argv.find((argument) => argument.startsWith("-"));

    if (unknown !== undefined) {
        throw new Error(`unknown option ${unknown} (${USAGE})`);
    }

    return { kind: "paths", files: argv.map(parseTargetArgument) };
};
