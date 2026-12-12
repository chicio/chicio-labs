import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen, nextLinkMock } from "@/test-utils";
import { ExerciseTable } from "./exercise-table";
import type { Content } from "@/types/content/content";
import type { ExerciseMetadata } from "@/types/content/data-structures-and-algorithms";

vi.mock("next/link", () => nextLinkMock());
vi.mock("matrix-design-system/markdown", () => ({
    Markdown: ({ content }: { content: string }) => <p>{content}</p>,
}));

const exercise = (slug: string, title: string, difficulty: ExerciseMetadata["difficulty"]) =>
    ({
        slug: { formatted: slug },
        frontmatter: {
            title,
            description: `About ${title}`,
            metadata: { technique: "dfs", leetcodeUrl: "https://leetcode.com", difficulty },
        },
    }) as unknown as Content<ExerciseMetadata>;

describe("ExerciseTable", () => {
    it("links every exercise through next/link, held back until the visitor shows intent", async () => {
        render(
            <ExerciseTable
                markdownId="graph"
                exercises={[
                    exercise("/data-structures-and-algorithms/exercise/islands", "Islands", "Medium"),
                    exercise("/data-structures-and-algorithms/exercise/clone-graph", "Clone Graph", "Hard"),
                ]}
            />,
        );
        const links = screen.getAllByRole("link");

        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Islands", "/data-structures-and-algorithms/exercise/islands"],
            ["Clone Graph", "/data-structures-and-algorithms/exercise/clone-graph"],
        ]);
        links.forEach((link) => expect(link).toHaveAttribute("data-prefetch", "false"));

        await userEvent.hover(links[0]);

        expect(links[0]).toHaveAttribute("data-prefetch", "null");
    });

    it("shows the difficulty and the description of each exercise", () => {
        render(
            <ExerciseTable
                markdownId="graph"
                exercises={[exercise("/data-structures-and-algorithms/exercise/islands", "Islands", "Medium")]}
            />,
        );

        expect(screen.getByText("Medium")).toBeInTheDocument();
        expect(screen.getByText("About Islands")).toBeInTheDocument();
    });
});
