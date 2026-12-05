import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const {
    mockPostsList,
    mockGetTags,
    mockGetPostsTotalPages,
    mockGetAuthorsWithPosts,
    mockGetPostsPaginationFor,
    mockGetPostsForTag,
    mockTopicsList,
    mockExercisesList,
    mockConsolesList,
    mockGamesList,
    mockMangasList,
    mockContent,
    mockGalleryContent,
    mockCollectionParams,
} = vi.hoisted(() => ({
    mockPostsList: vi.fn(),
    mockGetTags: vi.fn(),
    mockGetPostsTotalPages: vi.fn(),
    mockGetAuthorsWithPosts: vi.fn(),
    mockGetPostsPaginationFor: vi.fn(),
    mockGetPostsForTag: vi.fn(),
    mockTopicsList: vi.fn(),
    mockExercisesList: vi.fn(),
    mockConsolesList: vi.fn(),
    mockGamesList: vi.fn(),
    mockMangasList: vi.fn(),
    mockContent: vi.fn(),
    mockGalleryContent: vi.fn(),
    mockCollectionParams: vi.fn(),
}));

vi.mock("@/lib/content/posts/posts", () => ({
    posts: { list: mockPostsList },
    getTags: mockGetTags,
    getPostsTotalPages: mockGetPostsTotalPages,
    getAuthorsWithPosts: mockGetAuthorsWithPosts,
    getPostsPaginationFor: mockGetPostsPaginationFor,
    getPostsForTag: mockGetPostsForTag,
    filterPostsForAuthor: (posts: { frontmatter: { authors: { id: string }[] } }[], authorId: string) =>
        posts.filter((post) => post.frontmatter.authors.some((author) => author.id === authorId)),
}));

vi.mock("@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms", () => ({
    topics: { list: mockTopicsList },
    exercises: { list: mockExercisesList },
}));

vi.mock("@/lib/content/videogames/videogames", () => ({
    consoles: { list: mockConsolesList },
    games: { list: mockGamesList },
}));

vi.mock("@/lib/content/manga/manga", () => ({
    mangas: { list: mockMangasList },
}));

/**
 * The sitemap's own job is composing registry entries and the post-derived listings into URLs, so it is
 * tested against a small fake registry. What the real registry contains is asserted in registry.test.ts.
 */
vi.mock("@/lib/content/registry", () => ({
    contentRegistry: [
        { slug: "/", markdown: vi.fn() },
        { slug: "/blog", markdown: vi.fn() },
        { slug: "/blog/stats", markdown: vi.fn() },
        { slug: "/contact", markdown: vi.fn() },
        { slug: "/data-structures-and-algorithms", markdown: vi.fn() },
        {
            slug: "/videogames",
            markdown: vi.fn(),
            content: () => [
                {
                    slug: { formatted: "/videogames", params: {} },
                    frontmatter: {
                        date: { year: 2020, month: 1, day: 1, formatted: "" },
                        image: "/videogames.jpg",
                        title: "Videogames",
                    },
                },
            ],
        },
        { slug: "/plain-page", markdown: vi.fn() },
        { slug: "/gallery", markdown: vi.fn(), content: mockGalleryContent },
        { slug: "/things/[thing]", markdown: vi.fn(), params: mockCollectionParams, content: mockContent },
    ],
}));

import { buildSitemap as sitemap } from "./sitemap-urls";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { generateTagSlug, tagSlugText } from "@/lib/tags/tags";

const url = (path: string) => `${siteMetadata.siteUrl}${path}`;

const findEntry = (path: string) => sitemap().find((entry) => entry.url === url(path));

const day = (year: number, month: number, dayOfMonth: number, updated?: [number, number, number]) => ({
    date: { year, month, day: dayOfMonth, formatted: "" },
    ...(updated && { updated: { year: updated[0], month: updated[1], day: updated[2], formatted: "" } }),
});

const post = (date: ReturnType<typeof day>, authorIds: string[] = ["fabrizio_duroni"], tags: string[] = []) => ({
    slug: { formatted: "/blog/post", params: {} },
    frontmatter: { ...date, image: "/post.jpg", title: "Post", tags, authors: authorIds.map((id) => ({ id })) },
});

const buildTime = new Date("2026-12-05T10:00:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(buildTime);
    mockPostsList.mockReturnValue([post(day(2026, 5, 1)), post(day(2025, 1, 1)), post(day(2024, 1, 1))]);
    mockGetTags.mockReturnValue([]);
    mockGetPostsTotalPages.mockReturnValue(0);
    mockGetAuthorsWithPosts.mockReturnValue([]);
    mockGetPostsPaginationFor.mockReturnValue(undefined);
    mockGetPostsForTag.mockReturnValue([]);
    mockTopicsList.mockReturnValue([]);
    mockExercisesList.mockReturnValue([]);
    mockConsolesList.mockReturnValue([]);
    mockGamesList.mockReturnValue([]);
    mockMangasList.mockReturnValue([]);
    mockCollectionParams.mockReturnValue([{ thing: "one" }]);
    mockGalleryContent.mockReturnValue([
        {
            slug: { formatted: "/gallery", params: {} },
            frontmatter: { ...day(2018, 11, 15), image: "/media/content/art/featured.png", title: "Art" },
        },
    ]);
    mockContent.mockReturnValue([
        {
            slug: { formatted: "/things/one", params: { thing: "one" } },
            frontmatter: { ...day(2024, 3, 4), image: "/one.jpg", title: "One" },
        },
    ]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("sitemap", () => {
    describe("registry content", () => {
        it("announces the homepage without a trailing slash", () => {
            expect(findEntry("")).toBeDefined();
        });

        it("announces a single page from the registry", () => {
            expect(findEntry("/plain-page")).toBeDefined();
        });

        it("takes the date and image of a content item from its own frontmatter", () => {
            const entry = findEntry("/things/one");

            expect(entry?.lastModified).toEqual(new Date("2024-03-04T00:00:00.000Z"));
            expect(entry?.images).toEqual([url("/one.jpg")]);
        });

        it("takes the updated date of a content item over its published date", () => {
            mockContent.mockReturnValue([
                {
                    slug: { formatted: "/things/one", params: { thing: "one" } },
                    frontmatter: { ...day(2024, 3, 4, [2025, 8, 9]), image: "/one.jpg", title: "One" },
                },
            ]);

            expect(findEntry("/things/one")?.lastModified).toEqual(new Date("2025-08-09T00:00:00.000Z"));
        });

        it("falls back to the site featured image for a page that carries no content", () => {
            expect(findEntry("/plain-page")?.images).toEqual([url(siteMetadata.featuredImage)]);
        });

        it("takes a page's image from its frontmatter rather than from a second declaration", () => {
            expect(findEntry("/gallery")?.images).toEqual([url("/media/content/art/featured.png")]);
        });

        it("takes a page's date from its frontmatter, not the build time", () => {
            expect(findEntry("/gallery")?.lastModified).toEqual(new Date("2018-11-15T00:00:00.000Z"));
        });

        it("expands a collection from its content rather than from its params", () => {
            sitemap();

            expect(mockContent).toHaveBeenCalled();
            expect(mockCollectionParams).not.toHaveBeenCalled();
        });
    });

    describe("standalone pages", () => {
        it("announces the clowns photos and videos pages, which belong to no registry entry", () => {
            expect(findEntry("/clowns/photos")).toBeDefined();
            expect(findEntry("/clowns/videos")).toBeDefined();
        });

        it("falls back to the site featured image and announces no date for them", () => {
            expect(findEntry("/clowns/photos")?.images).toEqual([url(siteMetadata.featuredImage)]);
            expect(findEntry("/clowns/photos")).not.toHaveProperty("lastModified");
        });

        it("keeps /chat out, since robots.txt disallows it and the page is noindex", () => {
            expect(findEntry("/chat")).toBeUndefined();
        });
    });

    describe("last modified of aggregate pages", () => {
        it("gives the homepage and the blog home the date of the newest post", () => {
            expect(findEntry("")?.lastModified).toEqual(new Date("2026-05-01T00:00:00.000Z"));
            expect(findEntry("/blog")?.lastModified).toEqual(new Date("2026-05-01T00:00:00.000Z"));
        });

        it("counts the update of an old post as its newest change", () => {
            mockPostsList.mockReturnValue([post(day(2026, 5, 1)), post(day(2020, 1, 1, [2026, 11, 20]))]);

            expect(findEntry("/blog")?.lastModified).toEqual(new Date("2026-11-20T00:00:00.000Z"));
        });

        it("gives the DSA home the date of its newest topic or exercise", () => {
            mockTopicsList.mockReturnValue([post(day(2025, 9, 24))]);
            mockExercisesList.mockReturnValue([post(day(2026, 3, 15))]);

            expect(findEntry("/data-structures-and-algorithms")?.lastModified).toEqual(
                new Date("2026-03-15T00:00:00.000Z"),
            );
        });

        it("gives the videogames index the date of its newest console or game rather than its own", () => {
            mockConsolesList.mockReturnValue([post(day(2024, 1, 1))]);
            mockGamesList.mockReturnValue([post(day(2026, 8, 8))]);

            expect(findEntry("/videogames")?.lastModified).toEqual(new Date("2026-08-08T00:00:00.000Z"));
        });

        it("keeps the stats page at the build time, since its data changes with every rebuild", () => {
            expect(findEntry("/blog/stats")?.lastModified).toEqual(buildTime);
        });

        it("announces no date for the contact page", () => {
            expect(findEntry("/contact")).toBeDefined();
            expect(findEntry("/contact")).not.toHaveProperty("lastModified");
        });

        it("announces no date for a page it cannot date, rather than the build time", () => {
            expect(findEntry("/plain-page")).not.toHaveProperty("lastModified");
        });
    });

    describe("post-derived listings", () => {
        it("announces the archive, tags and authors listings", () => {
            expect(findEntry("/blog/archive")).toBeDefined();
            expect(findEntry("/blog/tags")).toBeDefined();
            expect(findEntry("/blog/authors")).toBeDefined();
        });

        it("dates the archive, tags and authors listings by the newest post", () => {
            ["/blog/archive", "/blog/tags", "/blog/authors"].forEach((path) => {
                expect(findEntry(path)?.lastModified).toEqual(new Date("2026-05-01T00:00:00.000Z"));
            });
        });

        it("announces one entry per pagination page, starting at one", () => {
            mockGetPostsTotalPages.mockReturnValue(3);

            expect(findEntry("/blog/posts/1")).toBeDefined();
            expect(findEntry("/blog/posts/3")).toBeDefined();
            expect(findEntry("/blog/posts/4")).toBeUndefined();
        });

        it("dates a pagination page by the newest post on that page", () => {
            mockGetPostsTotalPages.mockReturnValue(2);
            mockGetPostsPaginationFor.mockImplementation((page: number) =>
                page === 1
                    ? { launchPost: post(day(2026, 5, 1)), postsGrouped: [[post(day(2026, 4, 1))]] }
                    : { launchPost: post(day(2023, 2, 2)), postsGrouped: [[post(day(2022, 1, 1))]] },
            );

            expect(findEntry("/blog/posts/1")?.lastModified).toEqual(new Date("2026-05-01T00:00:00.000Z"));
            expect(findEntry("/blog/posts/2")?.lastModified).toEqual(new Date("2023-02-02T00:00:00.000Z"));
        });

        it("announces every tag, dated by the newest post carrying it", () => {
            mockGetTags.mockReturnValue([
                {
                    tagValue: "swift",
                    slug: generateTagSlug("swift"),
                    count: 2,
                    tagSlugText: tagSlugText("swift"),
                },
            ]);
            mockGetPostsForTag.mockReturnValue([post(day(2022, 7, 7)), post(day(2021, 1, 1))]);

            expect(findEntry("/blog/tag/swift")?.lastModified).toEqual(new Date("2022-07-07T00:00:00.000Z"));
            expect(mockGetPostsForTag).toHaveBeenCalledWith("swift");
        });

        it("announces no tag URL with a trailing slash", () => {
            mockGetTags.mockReturnValue(
                ["swift", "objective-c", "react native"].map((tagValue) => ({
                    tagValue,
                    slug: generateTagSlug(tagValue),
                    count: 1,
                    tagSlugText: tagSlugText(tagValue),
                })),
            );
            mockGetPostsForTag.mockReturnValue([post(day(2022, 7, 7))]);

            const tagUrls = sitemap()
                .map((entry) => entry.url)
                .filter((url) => url.includes("/blog/tag/"));

            expect(tagUrls).toEqual([
                `${siteMetadata.siteUrl}/blog/tag/swift`,
                `${siteMetadata.siteUrl}/blog/tag/objective-c`,
                `${siteMetadata.siteUrl}/blog/tag/react-native`,
            ]);
            tagUrls.forEach((url) => expect(url.endsWith("/")).toBe(false));
        });

        it("announces every author who has posts, dated by the newest post they wrote", () => {
            mockGetAuthorsWithPosts.mockReturnValue([{ author: { id: "ada_lovelace" }, postCount: 2 }]);
            mockPostsList.mockReturnValue([
                post(day(2026, 5, 1)),
                post(day(2024, 4, 4), ["ada_lovelace"]),
                post(day(2023, 3, 3), ["ada_lovelace"]),
            ]);

            expect(findEntry("/blog/author/ada-lovelace")?.lastModified).toEqual(new Date("2024-04-04T00:00:00.000Z"));
        });

        it("leaves out the site owner, whose author page is about-me instead", () => {
            mockGetAuthorsWithPosts.mockReturnValue([{ author: { id: "fabrizio_duroni" }, postCount: 9 }]);

            expect(findEntry("/blog/author/fabrizio-duroni")).toBeUndefined();
        });
    });

    describe("output", () => {
        it("gives every entry an absolute url and neither priority nor change frequency", () => {
            mockGetPostsTotalPages.mockReturnValue(1);

            sitemap().forEach((entry) => {
                expect(entry.url.startsWith(siteMetadata.siteUrl)).toBe(true);
                expect(entry).not.toHaveProperty("priority");
                expect(entry).not.toHaveProperty("changeFrequency");
            });
        });

        it("announces no url twice", () => {
            mockGetPostsTotalPages.mockReturnValue(2);
            const urls = sitemap().map((entry) => entry.url);

            expect(new Set(urls).size).toBe(urls.length);
        });
    });
});
