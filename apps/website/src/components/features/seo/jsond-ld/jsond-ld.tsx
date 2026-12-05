import { createStructuredData, JsonLdType } from "@/lib/seo/seo";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { Author } from "@/types/content/author";
import { PublishDate } from "@/types/content/frontmatter";
import { FC } from "react";

type JsonLdProps = {
    type: JsonLdType;
    url: string;
    imageUrl: string;
    title: string;
    keywords?: string[];
    description?: string;
    date?: PublishDate;
    updated?: PublishDate;
    authors?: Author[];
};

export const JsonLd: FC<JsonLdProps> = ({
    type,
    url,
    imageUrl,
    title,
    date,
    updated,
    authors,
    description,
    keywords,
}) => (
    <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
            __html: JSON.stringify(
                createStructuredData({
                    type,
                    url,
                    imageUrl,
                    author: siteMetadata.author,
                    title,
                    links: siteMetadata.contacts.links,
                    date,
                    updated,
                    authors,
                    description,
                    keywords,
                }),
            ),
        }}
    />
);
