import { Author, authors } from "@/types/content/author";
import { authorHref, ownerAuthorId } from "@/lib/content/authors/author-slug";
import { personProfile } from "@/types/configuration/person-profile";
import { siteMetadata, SiteMetadataSocialLinks } from "@/types/configuration/site-metadata";
import type { Metadata } from "next";
import { PublishDate } from "@/types/content/frontmatter";

export type OgPageType = "website" | "article" | "profile";

const defaultKeywords = [
    "fabrizio duroni",
    "chicio",
    "chicio86",
    "mobile development",
    "iOS",
    "apple",
    "android",
    "react",
    "react native",
    "frontend",
    "nextjs",
    "expo",
    "typescript",
    "kotlin",
    "java",
    "xcode",
    "swift",
    "swiftui",
    "backend",
];

export const createMetadata = ({
    author,
    title,
    slug: url,
    imageUrl,
    ogPageType,
    description,
    keywords,
}: {
    author: string;
    title: string;
    slug: string;
    imageUrl: string;
    ogPageType: OgPageType;
    description?: string;
    keywords?: string[];
}): Metadata => ({
    metadataBase: new URL(siteMetadata.siteUrl),
    title,
    description: description || title,
    authors: [{ name: author }],
    keywords: keywords || defaultKeywords,
    openGraph: {
        title,
        description: description || title,
        url,
        siteName: author,
        images: [{ url: imageUrl }],
        locale: "en_US",
        type: ogPageType,
    },
    alternates: {
        canonical: url,
    },
    twitter: {
        card: "summary_large_image",
        title,
        description: description || title,
        images: [imageUrl],
        site: "@chicio86",
        creator: "@chicio86",
    },
    other: {
        "p:domain_verify": "33d2d5dad0e1496d9f7974925340ea50",
        "apple-mobile-web-app-status-bar-style": "black",
        "msapplication-config": "browserconfig.xml",
        "msapplication-TileColor": "#303f9f",
        "msapplication-TileImage": "/mstile-144x144.png",
        "yandex-verification": "741cf901cb1dbdf5",
        "article:publisher": "https://www.facebook.com/fabrizio.duroni",
        "fb:app_id": "443203349348229",
    },
});

export type JsonLdType = "WebSite" | "Blog" | "CollectionPage" | "WebPage" | "TechArticle" | "BlogPosting" | "Person";

type ArticleJsonLdType = "BlogPosting" | "TechArticle";

const websiteId = `${siteMetadata.siteUrl}/#website`;
const personId = `${siteMetadata.siteUrl}/#person`;
const blogId = `${siteMetadata.siteUrl}/#blog`;

const isArticle = (type: JsonLdType): type is ArticleJsonLdType => type === "BlogPosting" || type === "TechArticle";

const entityId = (type: JsonLdType, url: string): string => {
    switch (type) {
        case "WebSite":
            return websiteId;
        case "Blog":
            return blogId;
        case "Person":
            return personId;
        default:
            return url;
    }
};

const absoluteUrl = (urlOrPath: string): string =>
    /^https?:\/\//.test(urlOrPath) ? urlOrPath : `${siteMetadata.siteUrl}${urlOrPath}`;

const formattedDate = (date: PublishDate): string =>
    `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}T00:00:00+00:00`;

const personEntity = (author: Pick<Author, "id" | "name" | "image">) => ({
    "@type": "Person" as const,
    ...(author.id === ownerAuthorId && { "@id": personId }),
    name: author.name,
    image: absoluteUrl(author.image),
    url: absoluteUrl(authorHref(author.id)),
});

export function createStructuredData({
    type,
    url,
    imageUrl,
    author,
    title,
    links,
    keywords,
    description,
    date,
    updated,
    authors: postAuthors,
}: {
    type: JsonLdType;
    url: string;
    imageUrl: string;
    author: string;
    title: string;
    links: SiteMetadataSocialLinks;
    keywords?: string[];
    description?: string;
    date?: PublishDate;
    updated?: PublishDate;
    authors?: Author[];
}) {
    const owner = personEntity({ id: ownerAuthorId, name: author, image: authors[ownerAuthorId].image });
    const isPerson = type === "Person";

    return {
        "@context": "https://schema.org",
        "@type": type,
        "@id": entityId(type, url),
        name: isPerson ? author : title,
        url,
        image: absoluteUrl(imageUrl),
        description: description || title,
        ...(type !== "WebSite" && !isPerson && { isPartOf: { "@id": websiteId } }),
        ...(isArticle(type) &&
            date && {
                datePublished: formattedDate(date),
                dateModified: formattedDate(updated ?? date),
            }),
        ...(isArticle(type) && {
            headline: title.length > 110 ? title.substring(0, 110) : title,
            mainEntityOfPage: {
                "@type": "WebPage",
                "@id": url,
            },
        }),
        ...(!isPerson && {
            author: postAuthors && postAuthors.length > 0 ? postAuthors.map(personEntity) : [owner],
            publisher: owner,
            keywords: keywords || defaultKeywords,
        }),
        ...(isPerson && {
            jobTitle: personProfile.jobTitle,
            worksFor: {
                "@type": "Organization" as const,
                name: personProfile.worksFor.name,
                url: personProfile.worksFor.url,
            },
            alumniOf: {
                "@type": "CollegeOrUniversity" as const,
                name: personProfile.alumniOf.name,
            },
            knowsAbout: personProfile.knowsAbout,
            sameAs: [
                links.twitter,
                links.facebook,
                links.linkedin,
                links.github,
                links.medium,
                links.devto,
                links.instagram,
                ...personProfile.otherProfiles,
            ],
        }),
    };
}
