import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import path from "node:path";
import { labProjects, standaloneProjects } from "./catalog";
import { mediaCopies } from "./images";
import { validateCatalog } from "./validate";

/**
 * The repository root is the first ancestor whose package.json declares workspaces. Counting folders up from this file
 * is wrong under mutation testing, which runs the tests from a copy of the workspace inside `.stryker-tmp/`.
 */
const findRepositoryRoot = (start: string): string => {
    for (let directory = start; ; directory = path.dirname(directory)) {
        const manifest = path.join(directory, "package.json");

        if (existsSync(manifest) && "workspaces" in JSON.parse(readFileSync(manifest, "utf8"))) {
            return directory;
        }

        if (path.dirname(directory) === directory) {
            throw new Error(`No repository root found above ${start}`);
        }
    }
};

const repositoryRoot = findRepositoryRoot(import.meta.dirname);

describe("catalog", () => {
    it("is sound against the real repository: every source path and card image exists", () => {
        const errors = validateCatalog({ labProjects, standaloneProjects }, (repoPath) =>
            existsSync(path.join(repositoryRoot, repoPath)),
        );

        expect(errors).toEqual([]);
    });

    it("keeps every Lab Project's card image inside its own Brand Kit", () => {
        const copies = mediaCopies({ labProjects, standaloneProjects: [] });

        for (const project of labProjects.filter((candidate) => candidate.cardImage !== undefined)) {
            expect(copies.map((copy) => copy.from)).toContain(`${project.sourcePath}/brand/${project.cardImage}`);
        }
    });

    it("lists the Lab Projects the hub documents, with a card image on every published one", () => {
        expect(labProjects.map((project) => project.id)).toEqual([
            "website",
            "matrix-design-system",
            "matrix-component-store",
            "matrix-rain-webgpu",
            "glossary-browser",
            "image-peek",
            "chicio-labs-sdlc",
            "chicio-labs-knowledge",
            "website-content",
            "eslint-plugin-chicio",
            "labs-hub",
            "labs-catalog",
            "knowledge-browser",
            "mutation-testing",
            "agent-tooling",
        ]);

        const withoutImage = labProjects.filter((project) => project.cardImage === undefined).map(({ id }) => id);

        expect(withoutImage).toEqual([
            "chicio-labs-sdlc",
            "chicio-labs-knowledge",
            "website-content",
            "eslint-plugin-chicio",
            "labs-hub",
            "labs-catalog",
            "knowledge-browser",
            "mutation-testing",
            "agent-tooling",
        ]);
    });

    it("points every Lab Project at its own Hub page and its own repository folder", () => {
        for (const project of labProjects) {
            expect(project.links.docs, project.id).toBe(`https://labs.fabrizioduroni.it/lab/${project.id}/`);
            expect(project.links.source, project.id).toBe(
                `https://github.com/chicio/chicio-labs/tree/main/${project.sourcePath}`,
            );
        }
    });

    it("gives every Lab Project one of the four kinds", () => {
        for (const project of labProjects) {
            expect(["website", "public-package", "public-plugin", "workbench"], project.id).toContain(project.kind);
        }
    });

    it("keeps Matrix Rain a Lab Project only, never a Standalone Project", () => {
        expect(standaloneProjects.map((project) => project.id)).not.toContain("matrix-rain-webgpu");
        expect(standaloneProjects).toHaveLength(7);
    });

    it("always links a Standalone Project's GitHub repository", () => {
        for (const project of standaloneProjects) {
            expect(project.links.github).toMatch(/^https:\/\/github\.com\/chicio\//);
        }
    });
});
