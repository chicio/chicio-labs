import { PageTitle } from "matrix-design-system";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { titleFor } from "@/lib/seo/page-title";
import { tracking } from "@/types/configuration/tracking";
import { ContentPage } from "@/components/features/content/content-page";
import { FC } from "react";
import { Tag } from "@/types/content/tag";
import { Tag as TagItem } from "@/components/features/design-system-next/tag";

interface BlogTagsProps {
    author: string;
    tags: Tag[];
}

export const BlogTags: FC<BlogTagsProps> = ({ tags, author }) => {
    return (
        <>
            <ContentPage author={author} trackingCategory={tracking.category.blog_tags}>
                <div className="container-fluid mb-5 p-0">
                    <PageTitle>Tags</PageTitle>
                    {tags.map((tag) => (
                        <TagItem
                            big={true}
                            link={tag.slug}
                            tag={`${tag.tagValue} (${tag.count})`}
                            key={tag!.tagValue}
                        />
                    ))}
                </div>
            </ContentPage>
            <JsonLd
                type="CollectionPage"
                url={`${siteMetadata.siteUrl}${slugs.blog.tags}`}
                imageUrl={siteMetadata.featuredImage}
                title={titleFor("Tags")}
                description="Every topic the Posts on Chicio Coding are tagged with."
                keywords={tags.map((tag) => tag.tagValue)}
            />
        </>
    );
};
