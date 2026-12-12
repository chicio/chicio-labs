import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen, nextLinkMock } from "@/test-utils";
import { Topics } from "./topics";

vi.mock("next/link", () => nextLinkMock());
vi.mock("@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms", () => ({
    topics: {
        list: () => [
            {
                slug: { formatted: "/data-structures-and-algorithms/topic/graph" },
                frontmatter: { title: "Graph", description: "Nodes and edges" },
            },
            {
                slug: { formatted: "/data-structures-and-algorithms/topic/heap" },
                frontmatter: { title: "Heap", description: "Priority queues" },
            },
        ],
    },
}));

describe("Topics", () => {
    it("links every topic through next/link, held back until the visitor shows intent", async () => {
        render(<Topics />);
        const links = screen.getAllByRole("link");

        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Graph", "/data-structures-and-algorithms/topic/graph"],
            ["Heap", "/data-structures-and-algorithms/topic/heap"],
        ]);
        links.forEach((link) => expect(link).toHaveAttribute("data-prefetch", "false"));

        await userEvent.hover(links[0]);

        expect(links[0]).toHaveAttribute("data-prefetch", "null");
    });

    it("shows each topic description next to its link", () => {
        render(<Topics />);

        expect(screen.getByText("Nodes and edges")).toBeInTheDocument();
        expect(screen.getByText("Priority queues")).toBeInTheDocument();
    });
});
