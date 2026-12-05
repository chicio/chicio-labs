import { describe, it, expect, vi } from "vitest";

vi.mock("@/components/content/blog/blog-author", () => ({ BlogAuthor: vi.fn() }));

import { generateMetadata } from "./page";
import { getAuthorsWithPosts, authorIdToSlug } from "@/lib/content/posts/posts";
import { ownerAuthorId } from "@/lib/content/authors/author-slug";
import { siteMetadata } from "@/types/configuration/site-metadata";

describe("Blog author page generateMetadata", () => {
    const guestAuthor = getAuthorsWithPosts().find((entry) => entry.author.id !== ownerAuthorId)!.author;
    const params = Promise.resolve({ authorId: authorIdToSlug(guestAuthor.id) });

    it("titles the page after the Author with the site name", async () => {
        const metadata = await generateMetadata({ params });

        expect(metadata.title).toBe(`Posts by ${guestAuthor.name} | Chicio Coding`);
    });

    it("describes the Author's Posts, not the whole site", async () => {
        const metadata = await generateMetadata({ params });

        expect(metadata.description).toContain(guestAuthor.name);
        expect(metadata.description).not.toBe(siteMetadata.description);
    });

    it("returns no metadata for an unknown Author", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ authorId: "nobody" }) });

        expect(metadata).toEqual({});
    });
});
