import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen, nextLinkMock } from "@/test-utils";
import { ContentLink } from "./content-link";

vi.mock("next/link", () => nextLinkMock());

describe("ContentLink", () => {
    describe("internal links", () => {
        it("renders a path inside the site through next/link with the hover Prefetch Strategy", async () => {
            render(<ContentLink href="/blog/posts/2">Page 2</ContentLink>);
            const link = screen.getByRole("link", { name: "Page 2" });

            expect(link).toHaveAttribute("href", "/blog/posts/2");
            expect(link).toHaveAttribute("data-prefetch", "false");

            await userEvent.hover(link);

            expect(link).toHaveAttribute("data-prefetch", "null");
        });

        it("keeps the query and the hash of the path", () => {
            render(<ContentLink href="/blog?page=2#comments">Comments</ContentLink>);

            expect(screen.getByRole("link")).toHaveAttribute("href", "/blog?page=2#comments");
        });

        it("passes every other attribute through unchanged and stays an anchor", () => {
            render(
                <ContentLink href="/about-me" className="custom" id="me" title="About" aria-label="About me">
                    About
                </ContentLink>,
            );
            const link = screen.getByRole("link");

            expect(link.tagName).toBe("A");
            expect(link).toHaveClass("custom");
            expect(link).toHaveAttribute("id", "me");
            expect(link).toHaveAttribute("title", "About");
            expect(link).toHaveAttribute("aria-label", "About me");
        });
    });

    describe("links that stay plain anchors", () => {
        it.each([
            ["a heading anchor", "#section"],
            ["a mailto link", "mailto:hello@example.com"],
            ["a tel link", "tel:+390000000"],
            ["an https link", "https://example.com/page"],
            ["an absolute link to the site itself", "https://www.fabrizioduroni.it/blog"],
            ["a protocol-relative link", "//example.com/page"],
            ["a relative link", "page"],
        ])("renders %s as a plain anchor without a prefetch hint", (_name, href) => {
            render(<ContentLink href={href}>Link</ContentLink>);
            const link = screen.getByRole("link");

            expect(link).toHaveAttribute("href", href);
            expect(link).not.toHaveAttribute("data-prefetch");
        });

        it("renders a link with a target as a plain anchor, even to a path of the site", () => {
            render(
                <ContentLink href="/blog" target="_blank" rel="noopener noreferrer">
                    Blog
                </ContentLink>,
            );
            const link = screen.getByRole("link");

            expect(link).not.toHaveAttribute("data-prefetch");
            expect(link).toHaveAttribute("target", "_blank");
            expect(link).toHaveAttribute("rel", "noopener noreferrer");
        });

        it("keeps the class and the attributes of a heading anchor", () => {
            render(
                <ContentLink href="#intro" className="heading-anchor" aria-hidden="true" tabIndex={-1}>
                    #
                </ContentLink>,
            );
            const link = document.querySelector("a")!;

            expect(link).toHaveClass("heading-anchor");
            expect(link).toHaveAttribute("aria-hidden", "true");
            expect(link).toHaveAttribute("tabindex", "-1");
        });

        it("renders an anchor without an href", () => {
            render(<ContentLink id="target">Target</ContentLink>);

            expect(document.querySelector("a")).not.toHaveAttribute("href");
        });
    });
});
