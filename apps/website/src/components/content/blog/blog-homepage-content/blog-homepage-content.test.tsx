import { describe, it, expect, vi } from "vitest";
import { render } from "@/test-utils";
import type { ReactNode } from "react";
import { BlogHomePageContent } from "./index";
import type { Content } from "@/types/content/content";
import type { Pagination } from "@/types/content/pagination";

vi.mock("@/components/features/content/content-page", () => ({
    ContentPage: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/content/blog/post-card", () => ({ PostCard: () => null }));
vi.mock("@/components/content/blog/posts-row", () => ({ PostsRow: () => null }));
vi.mock("@/components/features/design-system-next/pagination-navigation", () => ({
    PaginationNavigation: () => null,
}));

const launchPost = {
    frontmatter: {
        title: "Launch",
        description: "The launch post",
        image: "/launch.jpg",
        tags: [],
        authors: [],
        date: { year: 2026, month: 1, day: 1, formatted: "Jan 01, 2026" },
    },
    slug: { formatted: "/blog/post/2026/01/01/launch", params: {} },
    readingTime: { text: "5 min read", minutes: 5, time: 300000, words: 1000 },
    contentFileRelativePath: "",
    content: "",
} as Content;

const paginationWith = (overrides: Partial<Pagination>): Pagination => ({
    launchPost,
    postsGrouped: [],
    previousPageUrl: undefined,
    nextPageUrl: "/blog/posts/2",
    totalPages: 4,
    ...overrides,
});

const readJsonLd = (container: HTMLElement) =>
    JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);

describe("BlogHomePageContent", () => {
    describe("structured data", () => {
        it("describes the first page, served at /blog, as the Blog", () => {
            const { container } = render(<BlogHomePageContent pagination={paginationWith({})} author="Fabrizio" />);
            const jsonLd = readJsonLd(container);

            expect(jsonLd["@type"]).toBe("Blog");
            expect(jsonLd["@id"]).toBe("https://www.fabrizioduroni.it/#blog");
            expect(jsonLd.url).toBe("https://www.fabrizioduroni.it/blog");
            expect(jsonLd.name).toBe("Blog | Chicio Coding");
        });

        it("describes page 2, whose previous page is the blog home, as a collection page", () => {
            const { container } = render(
                <BlogHomePageContent
                    pagination={paginationWith({ previousPageUrl: "/blog", nextPageUrl: "/blog/posts/3" })}
                    author="Fabrizio"
                />,
            );
            const jsonLd = readJsonLd(container);

            expect(jsonLd["@type"]).toBe("CollectionPage");
            expect(jsonLd["@id"]).toBe("https://www.fabrizioduroni.it/blog/posts/2");
            expect(jsonLd.name).toBe("Blog, page 2 | Chicio Coding");
        });

        it("describes a later page by the number after its previous page", () => {
            const { container } = render(
                <BlogHomePageContent
                    pagination={paginationWith({ previousPageUrl: "/blog/posts/3", nextPageUrl: undefined })}
                    author="Fabrizio"
                />,
            );
            const jsonLd = readJsonLd(container);

            expect(jsonLd["@id"]).toBe("https://www.fabrizioduroni.it/blog/posts/4");
            expect(jsonLd.name).toBe("Blog, page 4 | Chicio Coding");
        });
    });
});
