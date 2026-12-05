import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { render, nextLinkMock } from "@/test-utils";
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
