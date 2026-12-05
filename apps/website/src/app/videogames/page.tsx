import { VideogamesCollection } from "@/components/content/videogames/videogames-collection";
import { videogamesHome } from "@/lib/content/videogames/videogames";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
    const { frontmatter } = videogamesHome.single()!;

    return createMetadata({
        author: siteMetadata.author,
        title: titleFor(frontmatter.title),
        description: frontmatter.description,
        slug: slugs.videogames.home,
        imageUrl: frontmatter.image,
        ogPageType: "website",
        keywords: frontmatter.tags,
    });
}

export default function VideogamesCollectionPage() {
    return <VideogamesCollection />;
}
