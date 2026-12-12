import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PaginationNavigation } from "./pagination-navigation";
import type { LinkComponent } from "../../../atoms/links/anchor-link";

describe("PaginationNavigation", () => {
    describe("render", () => {
        it("renders Previous link when previousPageUrl is provided", () => {
            render(<PaginationNavigation previousPageUrl="/blog/page/1" nextPageUrl={undefined} />);
            expect(screen.getByText("Previous")).toBeInTheDocument();
        });

        it("renders Next link when nextPageUrl is provided", () => {
            render(<PaginationNavigation previousPageUrl={undefined} nextPageUrl="/blog/page/3" />);
            expect(screen.getByText("Next")).toBeInTheDocument();
        });

        it("renders both links when both URLs are provided", () => {
            render(<PaginationNavigation previousPageUrl="/blog/page/1" nextPageUrl="/blog/page/3" />);
            expect(screen.getByText("Previous")).toBeInTheDocument();
            expect(screen.getByText("Next")).toBeInTheDocument();
        });

        it("renders nothing when both URLs are undefined", () => {
            const { container } = render(<PaginationNavigation previousPageUrl={undefined} nextPageUrl={undefined} />);
            expect(screen.queryByText("Previous")).not.toBeInTheDocument();
            expect(screen.queryByText("Next")).not.toBeInTheDocument();
            expect(container.querySelector("a")).toBeNull();
        });
    });

    describe("link component", () => {
        const CustomLink: LinkComponent = ({ href, children, onClick }) => (
            <a href={href} data-testid="custom-link" onClick={onClick}>
                {children}
            </a>
        );

        it("renders both pills through the injected link component", () => {
            render(
                <PaginationNavigation
                    previousPageUrl="/blog/page/1"
                    nextPageUrl="/blog/page/3"
                    linkComponent={CustomLink}
                />,
            );
            const links = screen.getAllByTestId("custom-link");
            expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
                ["Previous", "/blog/page/1"],
                ["Next", "/blog/page/3"],
            ]);
        });

        it("keeps the click handlers when a link component is injected", async () => {
            const onPreviousClick = vi.fn();
            const onNextClick = vi.fn();
            render(
                <PaginationNavigation
                    previousPageUrl="/blog/page/1"
                    onPreviousClick={onPreviousClick}
                    nextPageUrl="/blog/page/3"
                    onNextClick={onNextClick}
                    linkComponent={CustomLink}
                />,
            );
            await userEvent.click(screen.getByText("Previous"));
            await userEvent.click(screen.getByText("Next"));
            expect(onPreviousClick).toHaveBeenCalledOnce();
            expect(onNextClick).toHaveBeenCalledOnce();
        });

        it("falls back to plain anchors without one", () => {
            render(<PaginationNavigation previousPageUrl="/blog/page/1" nextPageUrl="/blog/page/3" />);
            expect(screen.queryByTestId("custom-link")).toBeNull();
            expect(screen.getAllByRole("link")).toHaveLength(2);
        });
    });

    describe("interaction", () => {
        it("calls onPreviousClick when Previous is clicked", async () => {
            const onPreviousClick = vi.fn();
            render(
                <PaginationNavigation
                    previousPageUrl="/blog/page/1"
                    onPreviousClick={onPreviousClick}
                    nextPageUrl={undefined}
                />,
            );
            await userEvent.click(screen.getByText("Previous"));
            expect(onPreviousClick).toHaveBeenCalledOnce();
        });

        it("calls onNextClick when Next is clicked", async () => {
            const onNextClick = vi.fn();
            render(
                <PaginationNavigation
                    previousPageUrl={undefined}
                    nextPageUrl="/blog/page/3"
                    onNextClick={onNextClick}
                />,
            );
            await userEvent.click(screen.getByText("Next"));
            expect(onNextClick).toHaveBeenCalledOnce();
        });
    });
});
