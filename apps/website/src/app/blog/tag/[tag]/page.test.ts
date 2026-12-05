import { beforeEach, describe, it, expect, vi } from "vitest";

const { mockGetTags, mockGetPostsForTag } = vi.hoisted(() => ({
    mockGetTags: vi.fn(),
    mockGetPostsForTag: vi.fn(),
}));

vi.mock("@/components/content/blog/blog-generic-post-list-page-template", () => ({
    BlogGenericPostListPageTemplate: vi.fn(),
}));

vi.mock("@/lib/content/posts/posts", () => ({
    getTags: mockGetTags,
    getPostsForTag: mockGetPostsForTag,
}));

import TagPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";
import { generateTagSlug, tagSlugText } from "@/lib/tags/tags";
import { siteMetadata } from "@/types/configuration/site-metadata";

const buildTag = (tagValue: string, count = 1) => ({
    tagValue,
    count,
    tagSlugText: tagSlugText(tagValue),
    slug: generateTagSlug(tagValue),
});

const knownTags = [buildTag("objective-c", 3), buildTag("react native", 2), buildTag("IDE")];

const params = (tag: string) => ({ params: Promise.resolve({ tag }) });

describe("Blog tag page", () => {
    beforeEach(() => {
        mockGetTags.mockReturnValue(knownTags);
        mockGetPostsForTag.mockReturnValue([]);
    });

    describe("generateMetadata", () => {
        it("has a title of its own that ends with the site name", async () => {
            const metadata = await generateMetadata(params("react-native"));

            expect(metadata.title).toBe("Posts tagged react native | Chicio Coding");
            expect(metadata.title).not.toBe(siteMetadata.title);
        });

        it("has a description of its own, short enough to show in a result snippet", async () => {
            const metadata = await generateMetadata(params("react-native"));

            expect(typeof metadata.description).toBe("string");
            expect(metadata.description).not.toBe(siteMetadata.description);
            expect(metadata.description!.length).toBeLessThanOrEqual(160);
            expect(metadata.openGraph?.description).toBe(metadata.description);
        });

        it("points the canonical URL at the page itself, without a trailing slash", async () => {
            const metadata = await generateMetadata(params("react-native"));

            expect(metadata.alternates?.canonical).toBe("/blog/tag/react-native");
        });

        it("keeps the hyphen of a Tag that has one in its name", async () => {
            const metadata = await generateMetadata(params("objective-c"));

            expect(metadata.title).toBe("Posts tagged objective-c | Chicio Coding");
            expect(metadata.alternates?.canonical).toBe("/blog/tag/objective-c");
        });

        it("keeps the case of the Tag", async () => {
            const metadata = await generateMetadata(params("IDE"));

            expect(metadata.alternates?.canonical).toBe("/blog/tag/IDE");
        });

        it("returns no metadata for a Tag that does not exist", async () => {
            expect(await generateMetadata(params("nope"))).toEqual({});
        });
    });

    describe("route", () => {
        it("answers 404 to a Tag it does not know", () => {
            expect(dynamicParams).toBe(false);
        });

        it("prerenders one page per Tag, by its slug text", async () => {
            expect(await generateStaticParams()).toEqual([
                { tag: "objective-c" },
                { tag: "react-native" },
                { tag: "IDE" },
            ]);
        });
    });

    describe("TagPage", () => {
        it("looks the Posts up by the Tag's own name, so a hyphenated Tag lists its Posts", async () => {
            const posts = [{ slug: { formatted: "/blog/post/x" } }];
            mockGetPostsForTag.mockReturnValue(posts);

            const element = await TagPage(params("objective-c"));

            expect(mockGetPostsForTag).toHaveBeenCalledWith("objective-c");
            expect(element.props.title).toBe("objective-c (1)");
            expect(element.props.posts).toBe(posts);
            expect(element.props.keywords).toEqual(["objective-c"]);
        });

        it("looks a Tag with spaces up by its name with the spaces back", async () => {
            await TagPage(params("react-native"));

            expect(mockGetPostsForTag).toHaveBeenCalledWith("react native");
        });

        it("throws not-found for a Tag that does not exist", async () => {
            await expect(TagPage(params("nope"))).rejects.toThrow();
            expect(mockGetPostsForTag).not.toHaveBeenCalled();
        });
    });
});
