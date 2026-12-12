import { PaginationNavigation } from "@/components/features/design-system-next/pagination-navigation";
import { ContentPage } from "@/components/features/content/content-page";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { titleFor } from "@/lib/seo/page-title";
import { tracking } from "@/types/configuration/tracking";
import { FC } from "react";
import { PostCard } from "@/components/content/blog/post-card";
import { PostsRow } from "@/components/content/blog/posts-row";
import { Pagination } from "@/types/content/pagination";

interface BlogHomeProps {
    pagination: Pagination;
    author: string;
}

const currentPageNumber = (previousPageUrl: string | undefined): number => {
    if (!previousPageUrl) {
        return 1;
    }

    if (previousPageUrl === slugs.blog.home) {
        return 2;
    }

    return Number(previousPageUrl.split("/").pop()) + 1;
};

export const BlogHomePageContent: FC<BlogHomeProps> = ({ pagination, author }) => {
    const { launchPost, postsGrouped, previousPageUrl, nextPageUrl } = pagination;
    const page = currentPageNumber(previousPageUrl);

    return (
        <>
            <ContentPage author={author} trackingCategory={tracking.category.blog_home} big={true}>
                <PostCard
                    big={true}
                    key={launchPost.slug.formatted}
                    slug={launchPost.slug.formatted}
                    title={launchPost.frontmatter.title}
                    image={launchPost.frontmatter.image}
                    authors={launchPost.frontmatter.authors}
                    date={launchPost.frontmatter.date.formatted}
                    readingTime={launchPost.readingTime.text!}
                    description={launchPost.frontmatter.description}
                    tags={launchPost.frontmatter.tags}
                />
                {postsGrouped.map((postsGroup, index) => (
                    <PostsRow postsGroup={postsGroup} key={`PostCardsRow${index}`} />
                ))}
                <PaginationNavigation previousPageUrl={previousPageUrl} nextPageUrl={nextPageUrl} />
            </ContentPage>
            {page === 1 ? (
                <JsonLd
                    type="Blog"
                    url={`${siteMetadata.siteUrl}${slugs.blog.home}`}
                    imageUrl={siteMetadata.featuredImage}
                    title={titleFor("Blog")}
                    description={siteMetadata.description}
                />
            ) : (
                <JsonLd
                    type="CollectionPage"
                    url={`${siteMetadata.siteUrl}${slugs.blog.blogPostsPage}/${page}`}
                    imageUrl={siteMetadata.featuredImage}
                    title={titleFor(`Blog, page ${page}`)}
                    description={`The Posts published on Chicio Coding, page ${page} of ${pagination.totalPages}.`}
                />
            )}
        </>
    );
};
