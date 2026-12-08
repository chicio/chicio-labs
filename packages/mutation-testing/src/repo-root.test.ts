import path from "node:path";
import { describe, expect, it } from "vitest";
import { findRepoRoot } from "./repo-root";

const filesOf = (manifests: Record<string, string>) => ({ read: (filePath: string) => manifests[filePath] });

describe("repo-root", () => {
    describe("findRepoRoot", () => {
        it("returns the first ancestor whose package.json declares workspaces", () => {
            const files = filesOf({
                "/repo/package.json": '{"workspaces": ["apps/*"]}',
                "/repo/apps/website/package.json": '{"name": "website"}',
            });

            expect(findRepoRoot("/repo/apps/website/src", files)).toBe("/repo");
        });

        it("accepts the start directory itself", () => {
            expect(findRepoRoot("/repo", filesOf({ "/repo/package.json": '{"workspaces": []}' }))).toBe("/repo");
        });

        it("skips a nested manifest without workspaces", () => {
            const files = filesOf({
                "/repo/package.json": '{"workspaces": []}',
                "/repo/packages/a/package.json": "{}",
            });

            expect(findRepoRoot("/repo/packages/a", files)).toBe("/repo");
        });

        it("fails when no ancestor is a repository root", () => {
            expect(() => findRepoRoot("/nowhere/deep", filesOf({}))).toThrow(
                `No repository root (a package.json with workspaces) found above /nowhere/deep`,
            );
        });

        it("resolves a relative start against the working directory", () => {
            const manifest = path.join(path.resolve("."), "package.json");

            expect(findRepoRoot(".", filesOf({ [manifest]: '{"workspaces": []}' }))).toBe(path.resolve("."));
        });
    });
});
