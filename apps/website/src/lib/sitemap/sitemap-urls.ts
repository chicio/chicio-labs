import type { MetadataRoute } from "next";
import {
    filterPostsForAuthor,
    getAuthorsWithPosts,
    getPostsForTag,
    getPostsPaginationFor,
    getPostsTotalPages,
    getTags,
    posts,
} from "@/lib/content/posts/posts";
import { authorIdToSlug, ownerAuthorId } from "@/lib/content/authors/author-slug";
import { exercises, topics } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { mangas } from "@/lib/content/manga/manga";
import { contentRegistry } from "@/lib/content/registry";
import { slugFor } from "@/lib/content/slug-template";
import { consoles, games } from "@/lib/content/videogames/videogames";
import { lastModifiedOf, newestLastModified } from "@/lib/sitemap/last-modified";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { Content } from "@/types/content/content";

const absoluteUrl = (path: string) => `${siteMetadata.siteUrl}${path === "/" ? "" : path}`;

const defaultImage = [absoluteUrl(siteMetadata.featuredImage)];

/**
 * Pages that index other content: they were last modified when the newest thing they list was.
 */
const indexedContent: Record<string, () => Content[]> = {
    "/": posts.list,
    [slugs.blog.home]: posts.list,
    [slugs.dataStructuresAndAlgorithms.home]: () => [...topics.list(), ...exercises.list()],
    [slugs.videogames.home]: () => [...consoles.list(), ...games.list()],
    [slugs.manga.home]: mangas.list,
};

/**
 * Pages whose data changes with every rebuild rather than with a piece of content: the weekly scheduled
 * rebuild refreshes them, so the build time is the honest date.
 */
const rebuiltPages = [slugs.blog.stats];

const withLastModified = (lastModified: Date | undefined) => (lastModified ? { lastModified } : {});

const lastModifiedOfAggregate = (slug: string): Date | undefined => {
    const indexed = indexedContent[slug];

    if (indexed) {
        return newestLastModified(indexed());
    }

    return rebuiltPages.includes(slug) ? new Date() : undefined;
};

/**
 * Everything the content registry knows about: every single page, and every item of every collection.
 * The registry is the record of what real content exists, so registering a section is all it takes for
 * its pages to be announced here.
 *
 * An entry that has content takes its date and image from that content's own frontmatter, the date being
 * its `updated` when it has one. The rest are aggregate pages with no date or image of their own: an index
 * takes the date of the newest thing it lists, a page rebuilt weekly takes the build time, and a page with
 * neither (the contact form) announces no date at all.
 */
const contentUrls = (): MetadataRoute.Sitemap =>
    contentRegistry.flatMap((entry) => {
        const content = entry.content?.();

        if (content) {
            return content.map((item) => ({
                url: absoluteUrl(item.slug.formatted),
                ...withLastModified(
                    indexedContent[entry.slug] ? lastModifiedOfAggregate(entry.slug) : lastModifiedOf(item),
                ),
                images: [absoluteUrl(item.frontmatter.image)],
            }));
        }

        return (entry.params?.() ?? [{}]).map((params) => ({
            url: absoluteUrl(slugFor(entry.slug, params)),
            ...withLastModified(lastModifiedOfAggregate(entry.slug)),
            images: defaultImage,
        }));
    });

/**
 * Routes that index the posts rather than being content themselves: pagination, the archive, and the
 * tag and author listings. They have no registry entry because they have no content of their own —
 * they are views over the posts, derived from post frontmatter, and take the date of the newest post
 * they show.
 */
const navigationUrls = (): MetadataRoute.Sitemap => {
    const allPosts = posts.list();

    const listings = [slugs.blog.blogArchive, slugs.blog.tags, slugs.blog.authors].map((path) => ({
        path,
        lastModified: newestLastModified(allPosts),
    }));

    const paginationPages = Array.from({ length: getPostsTotalPages() }, (_, index) => {
        const pagination = getPostsPaginationFor(index + 1);

        return {
            path: `${slugs.blog.blogPostsPage}/${index + 1}`,
            lastModified: pagination && newestLastModified([pagination.launchPost, ...pagination.postsGrouped.flat()]),
        };
    });

    const tagPages = getTags().map((tag) => ({
        path: tag.slug,
        lastModified: newestLastModified(getPostsForTag(tag.tagValue)),
    }));

    const authorPages = getAuthorsWithPosts()
        .filter((entry) => entry.author.id !== ownerAuthorId)
        .map((entry) => ({
            path: slugs.blog.author.replace("[authorId]", authorIdToSlug(entry.author.id)),
            lastModified: newestLastModified(filterPostsForAuthor(allPosts, entry.author.id)),
        }));

    return [...listings, ...paginationPages, ...tagPages, ...authorPages].map(({ path, lastModified }) => ({
        url: absoluteUrl(path),
        ...withLastModified(lastModified),
        images: defaultImage,
    }));
};

/**
 * Pages that are real and indexable but belong to no content section, so the registry does not list them.
 */
const standalonePages = ["/clowns/photos", "/clowns/videos"];

const standaloneUrls = (): MetadataRoute.Sitemap =>
    standalonePages.map((path) => ({ url: absoluteUrl(path), images: defaultImage }));

/**
 * `/chat` is left out on purpose: robots.txt disallows it and the page is `noindex`, so listing it would
 * show as an error in Search Console.
 */
export const buildSitemap = (): MetadataRoute.Sitemap => [...contentUrls(), ...navigationUrls(), ...standaloneUrls()];
