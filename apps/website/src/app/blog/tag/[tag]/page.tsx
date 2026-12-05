import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { tracking } from "@/types/configuration/tracking";
import { getPostsForTag, getTags } from "@/lib/content/posts/posts";
import { NextTagParameters } from "@/types/next/page-parameters";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { createMetadata } from "@/lib/seo/seo";
import { BlogGenericPostListPageTemplate } from "@/components/content/blog/blog-generic-post-list-page-template";
import { generateTagSlug } from "@/lib/tags/tags";

export const dynamicParams = false;

const findTag = (slugText: string) => getTags().find((tag) => tag.tagSlugText === slugText);

export async function generateMetadata({ params }: NextTagParameters): Promise<Metadata> {
    const { tag } = await params;
    const knownTag = findTag(tag);

    if (!knownTag) {
        return {};
    }

    return createMetadata({
        author: siteMetadata.author,
        title: titleFor(`Posts tagged ${knownTag.tagValue}`),
        description: `All the Posts tagged ${knownTag.tagValue} on Fabrizio Duroni's blog, newest first.`,
        slug: generateTagSlug(knownTag.tagValue),
        imageUrl: siteMetadata.featuredImage,
        ogPageType: "website",
    });
}

export async function generateStaticParams() {
    const tags = getTags();

    return tags.map((tag) => ({
        tag: tag.tagSlugText,
    }));
}

export default async function TagPage({ params }: NextTagParameters) {
    const { tag } = await params;
    const knownTag = findTag(tag);

    if (!knownTag) {
        notFound();
    }

    const posts = getPostsForTag(knownTag.tagValue);
    const tagHeader = `${knownTag.tagValue} (${posts.length})`;

    return (
        <BlogGenericPostListPageTemplate
            title={tagHeader}
            posts={posts}
            author={siteMetadata.author}
            trackingCategory={tracking.category.blog_tag}
            keywords={[knownTag.tagValue]}
        />
    );
}
