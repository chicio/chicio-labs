import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { readFile, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { findRepoRoot } from "./repo-root";
import type { RunEnvironment } from "./run";

const fileText = (filePath: string): string | undefined =>
    existsSync(filePath) ? readFileSync(filePath, "utf8") : undefined;

const execute = (
    command: string,
    args: string[],
    cwd: string,
    stdio: "inherit" | "pipe",
): Promise<{ code: number; stdout: string }> =>
    new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd,
            stdio: ["ignore", stdio === "pipe" ? "pipe" : "inherit", "inherit"],
        });
        const chunks: Buffer[] = [];

        child.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
        child.on("error", reject);
        child.on("close", (code) => resolve({ code: code ?? 1, stdout: Buffer.concat(chunks).toString("utf8") }));
    });

/** The real git, filesystem and child processes, rooted at the repository that contains `start`. */
export const createNodeEnvironment = (start: string): RunEnvironment => {
    const root = findRepoRoot(start, { read: fileText });
    const absolute = (repoPath: string): string => path.join(root, repoPath);

    return {
        git: async (args) => {
            const { code, stdout } = await execute("git", args, root, "pipe");

            if (code !== 0) {
                throw new Error(`git ${args.join(" ")} exited with code ${code}`);
            }

            return stdout;
        },
        run: async (command, args, directory) => (await execute(command, args, absolute(directory), "inherit")).code,
        readFile: async (repoPath) =>
            existsSync(absolute(repoPath)) ? readFile(absolute(repoPath), "utf8") : undefined,
        removeDirectory: (repoPath) => rm(absolute(repoPath), { recursive: true, force: true }),
        removeEmptyDirectory: async (repoPath) => {
            await rmdir(absolute(repoPath)).catch(() => undefined);
        },
    };
};
