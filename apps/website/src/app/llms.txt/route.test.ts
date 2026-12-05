import { describe, it, expect, vi } from "vitest";

const { mockListPosts, mockGetTags, mockListDsaTopics, mockPageContent, mockListManga } = vi.hoisted(() => ({
    mockListPosts: vi.fn(),
    mockGetTags: vi.fn(),
    mockListDsaTopics: vi.fn(),
    mockPageContent: vi.fn(),
    mockListManga: vi.fn<() => unknown[]>(() => []),
}));

vi.mock("@/lib/content/posts/posts", () => ({
    posts: { list: mockListPosts },
    getTags: mockGetTags,
}));

vi.mock("@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms", () => ({
    topics: { list: mockListDsaTopics },
}));

vi.mock("@/lib/content/manga/manga", () => ({
    mangas: { list: mockListManga },
}));

/**
 * The page list comes from the registry, so a fake one proves the derivation without depending on how
 * many pages the site currently has. The real registry's contents are asserted in registry.test.ts.
 */
vi.mock("@/lib/content/registry", () => ({
    contentRegistry: [
        { slug: "/", markdown: vi.fn() },
        { slug: "/videogames", markdown: vi.fn() },
        { slug: "/an-mdx-page", markdown: vi.fn(), content: mockPageContent },
        { slug: "/blog/post/[year]/[month]/[day]/[slug]", markdown: vi.fn(), params: vi.fn(() => []) },
    ],
}));

import { GET } from "./route";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { generateTagSlug, tagSlugText } from "@/lib/tags/tags";

const makeFakePost = (slug: string, title: string) => ({
    slug: { formatted: `/blog/post/2024/01/01/${slug}` },
    frontmatter: {
        title,
        description: `Description for ${title}`,
    },
});

const makeFakeTag = (tagValue: string, count: number) => ({
    tagValue,
    slug: generateTagSlug(tagValue),
    count,
    tagSlugText: tagSlugText(tagValue),
});

const makeFakeDsaTopic = (topic: string) => ({
    slug: { formatted: `/data-structures-and-algorithms/topic/${topic}` },
    frontmatter: {
        title: `DSA: ${topic}`,
        description: `Learn about ${topic}`,
    },
});

describe("GET /llms.txt", () => {
    describe("response shape", () => {
        it("returns 200 with text/plain content-type", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
        });

        it("includes cache-control header", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            expect(response.headers.get("Cache-Control")).toContain("max-age=3600");
        });
    });

    describe("content", () => {
        it("includes site title and description", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            const text = await response.text();
            expect(text).toContain("Fabrizio Duroni");
            expect(text).toContain("Chicio Coding");
        });

        it("announces the site with a single summary blockquote carrying the site description", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const text = await (await GET()).text();
            const blockquotes = text.split("\n").filter((line) => line.startsWith(">"));

            expect(blockquotes).toEqual([`> ${siteMetadata.description}`]);
            expect(text).not.toContain("Official blog");
            expect(text).not.toContain("Property of");
        });

        it("describes the current content of the site", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const text = await (await GET()).text();

            expect(text).toContain("AI-assisted development");
            expect(text).toContain("videogames and manga Collections");
        });

        it("lists blog posts with links", async () => {
            mockListPosts.mockReturnValue([makeFakePost("my-post", "Awesome React Article")]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            const text = await response.text();
            expect(text).toContain("Awesome React Article");
            expect(text).toContain("/blog/post/2024/01/01/my-post");
        });

        it("lists tags with post counts", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([makeFakeTag("typescript", 7)]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            const text = await response.text();
            expect(text).toContain("typescript");
            expect(text).toContain("7 posts");
        });

        it("links every tag by its URL without a trailing slash", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([makeFakeTag("typescript", 7), makeFakeTag("react native", 2)]);
            mockListDsaTopics.mockReturnValue([]);

            const response = await GET();
            const text = await response.text();
            const tagUrls = [...text.matchAll(/\]\((https?:\/\/[^)]*\/blog\/tag\/[^)]*)\)/g)].map((match) => match[1]);

            expect(tagUrls).toEqual([
                `${siteMetadata.siteUrl}/blog/tag/typescript`,
                `${siteMetadata.siteUrl}/blog/tag/react-native`,
            ]);
            tagUrls.forEach((url) => expect(url.endsWith("/")).toBe(false));
        });

        it("lists every manga with its link and description", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);
            mockListManga.mockReturnValue([
                {
                    slug: { formatted: "/manga/death-note" },
                    frontmatter: { title: "Death Note Complete Edition", description: "A psychological thriller" },
                },
            ]);

            const text = await (await GET()).text();

            expect(text).toContain("## Manga");
            expect(text).toContain(`[Death Note Complete Edition](${siteMetadata.siteUrl}/manga/death-note)`);
            expect(text).toContain("A psychological thriller");
        });

        it("links every single page the registry knows about, so a registered section is advertised", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);
            mockPageContent.mockReturnValue([]);

            const text = await (await GET()).text();

            expect(text).toContain(`(${siteMetadata.siteUrl}/videogames)`);
            expect(text).toContain(`(${siteMetadata.siteUrl}/an-mdx-page)`);
        });

        it("describes an MDX page with its own frontmatter title and description", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);
            mockPageContent.mockReturnValue([
                {
                    slug: { formatted: "/an-mdx-page", params: {} },
                    frontmatter: { title: "Real Title", description: "Real description" },
                },
            ]);

            const text = await (await GET()).text();

            expect(text).toContain("[Real Title]");
            expect(text).toContain("Real description");
        });

        it("links the homepage without a trailing slash, and never stringifies a slug object", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);
            mockPageContent.mockReturnValue([]);

            const text = await (await GET()).text();

            expect(text).toContain(`[Home](${siteMetadata.siteUrl})`);
            expect(text).not.toContain("[object Object]");
        });

        it("does not expand a collection template into a page link", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([]);
            mockPageContent.mockReturnValue([]);

            const text = await (await GET()).text();

            expect(text).not.toContain("[year]");
        });

        it("lists DSA topics with links", async () => {
            mockListPosts.mockReturnValue([]);
            mockGetTags.mockReturnValue([]);
            mockListDsaTopics.mockReturnValue([makeFakeDsaTopic("binary-search")]);

            const response = await GET();
            const text = await response.text();
            expect(text).toContain("binary-search");
        });
    });
});
