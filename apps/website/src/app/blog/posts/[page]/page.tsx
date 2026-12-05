import { BlogHomePageContent } from "@/components/content/blog/blog-homepage-content";
import { getPostsPaginationFor, getPostsTotalPages } from "@/lib/content/posts/posts";
import { createMetadata } from "@/lib/seo/seo";
import { NextPostPaginationParameters } from "@/types/next/page-parameters";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata({ params }: NextPostPaginationParameters): Promise<Metadata> {
    const { page } = await params;

    return createMetadata({
        author: siteMetadata.author,
        title: titleFor(`Blog, page ${page}`),
        description: `Page ${page} of Fabrizio Duroni's blog: older Posts on software engineering, computer graphics and AI-assisted coding.`,
        slug: `${siteMetadata.siteUrl}${slugs.blog.blogPostsPage}/${page}`,
        imageUrl: siteMetadata.featuredImage,
        ogPageType: "website",
    });
}

export async function generateStaticParams() {
    const totalPages = getPostsTotalPages();
    const pageParams = [];

    for (let page = 2; page <= totalPages; page++) {
        pageParams.push({ page: `${page}` });
    }

    return pageParams;
}

export default async function BlogHomePage({ params }: NextPostPaginationParameters) {
    const { page } = await params;
    const pageParam = parseInt(page || "1", 10);
    const pagination = getPostsPaginationFor(pageParam);

    if (!pagination) {
        notFound();
    }

    return <BlogHomePageContent pagination={pagination} author={siteMetadata.author} />;
}
