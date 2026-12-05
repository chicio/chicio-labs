import { InternalLink } from "@/components/features/design-system-next/internal-link";
import { PageTitle } from "matrix-design-system";
import { Content } from "@/types/content/content";
import { FC } from "react";
import { ContentPage } from "@/components/features/content/content-page";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { generateTagSlug } from "@/lib/tags/tags";
import { titleFor } from "@/lib/seo/page-title";
import type { PrefetchStrategy } from "@/components/features/design-system-next/tag";

export interface BlogGenericPostListPageProps {
    title: string;
    posts: Content[];
    author: string;
    trackingCategory: string;
    keywords?: string[];
    prefetch?: PrefetchStrategy;
}

const listingStructuredData = (title: string, keywords?: string[]) => {
    const tag = keywords?.[0];

    if (tag) {
        const tagName = tag.replaceAll("-", " ");

        return {
            type: "CollectionPage" as const,
            url: `${siteMetadata.siteUrl}${generateTagSlug(tag)}`,
            imageUrl: siteMetadata.featuredImage,
            title: titleFor(`Posts tagged ${tagName}`),
            description: `All the Posts on Chicio Coding tagged ${tagName}.`,
            keywords,
        };
    }

    return {
        type: "CollectionPage" as const,
        url: `${siteMetadata.siteUrl}${slugs.blog.blogArchive}`,
        imageUrl: siteMetadata.featuredImage,
        title: titleFor(title),
        description: "Every Post published on Chicio Coding, from the newest to the oldest.",
        keywords,
    };
};

export const BlogGenericPostListPageTemplate: FC<BlogGenericPostListPageProps> = ({
    title,
    posts,
    author,
    trackingCategory,
    keywords,
    prefetch = "viewport",
}) => (
    <ContentPage author={author} trackingCategory={trackingCategory}>
        <PageTitle>{title}</PageTitle>
        {posts.map((post) => (
            <div
                className="container-fluid mb-4 flex flex-col items-start px-0 md:flex-row md:items-center"
                key={post.slug.formatted}
            >
                <div className="flex-1/6">
                    <time className="text-xl">{post.frontmatter.date.formatted}</time>
                </div>
                <div className="flex-5/6">
                    <InternalLink className="text-xl" prefetch={prefetch} to={post.slug.formatted}>
                        {post.frontmatter.title}
                    </InternalLink>
                </div>
            </div>
        ))}
        <JsonLd {...listingStructuredData(title, keywords)} />
    </ContentPage>
);
