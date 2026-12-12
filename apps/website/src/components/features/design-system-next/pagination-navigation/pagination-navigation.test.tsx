import { describe, it, expect, vi } from "vitest";
import { render, screen, nextLinkMock } from "@/test-utils";
import { PaginationNavigation } from "./pagination-navigation";

vi.mock("next/link", () => nextLinkMock());

describe("PaginationNavigation binding", () => {
    it("renders both pills through next/link", () => {
        render(<PaginationNavigation previousPageUrl="/blog" nextPageUrl="/blog/posts/3" />);
        const links = screen.getAllByRole("link");
        expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
            ["Previous", "/blog"],
            ["Next", "/blog/posts/3"],
        ]);
        links.forEach((link) => expect(link).toHaveAttribute("data-prefetch", "undefined"));
    });

    it("renders only the side that has a page", () => {
        render(<PaginationNavigation previousPageUrl={undefined} nextPageUrl="/blog/posts/2" />);
        expect(screen.getAllByRole("link")).toHaveLength(1);
    });
});
