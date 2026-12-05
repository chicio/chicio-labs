import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen, nextLinkMock } from "@/test-utils";
import { generateTagSlug, tagSlugText } from "@/lib/tags/tags";
import { BlogTags } from "./index";
import type { Tag } from "@/types/content/tag";

vi.mock("next/link", () => nextLinkMock());
vi.mock("@/lib/tracking/tracking", () => ({ trackWith: vi.fn() }));

vi.mock("@/components/features/content/content-page", () => ({
    ContentPage: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

const tags: Tag[] = [
    { tagValue: "react", tagSlugText: "react", slug: "/blog/tag/react", count: 8 },
    { tagValue: "node", tagSlugText: "node", slug: "/blog/tag/node", count: 5 },
];

describe("BlogTags", () => {
    describe("tag chips", () => {
        it("link to the Tag URL, without a trailing slash", () => {
            const hyphenated: Tag[] = [
                {
                    tagValue: "react native",
                    tagSlugText: tagSlugText("react native"),
                    slug: generateTagSlug("react native"),
                    count: 2,
                },
            ];

            render(<BlogTags author="Fabrizio Duroni" tags={hyphenated} />);

            expect(screen.getByRole("link", { name: /react native \(2\)/ })).toHaveAttribute(
                "href",
                "/blog/tag/react-native",
            );
        });
    });

    describe("structured data", () => {
        it("describes the page as a collection page with its own id", () => {
            const { container } = render(<BlogTags author="Fabrizio Duroni" tags={tags} />);
            const jsonLd = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);

            expect(jsonLd["@type"]).toBe("CollectionPage");
            expect(jsonLd["@id"]).toBe("https://www.fabrizioduroni.it/blog/tags");
            expect(jsonLd.name).toBe("Tags | Chicio Coding");
            expect(jsonLd.keywords).toEqual(["react", "node"]);
        });
    });
});
