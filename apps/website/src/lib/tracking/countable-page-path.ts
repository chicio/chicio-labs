import { buildSitemap } from "@/lib/sitemap/sitemap-urls";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

/**
 * The real pages robots.txt keeps out of search engines, and so out of the sitemap, that still have
 * readers.
 */
const pagesOutsideTheSitemap = [slugs.chat];

let countablePaths: Set<string> | undefined;

const buildCountablePaths = (): Set<string> => {
    const sitemapPaths = buildSitemap().map((entry) => entry.url.replace(siteMetadata.siteUrl, "") || "/");

    return new Set([...sitemapPaths, ...pagesOutsideTheSitemap]);
};

/**
 * Only a real page is counted: the sitemap's pages plus the ones robots.txt keeps out. Computed once per
 * function instance, since the content only changes with a deploy.
 */
export const isCountablePagePath = (path: string): boolean => {
    countablePaths ??= buildCountablePaths();

    return countablePaths.has(path);
};
