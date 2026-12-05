import { CookiePolicy } from "@/components/content/cookie-policy/cookie-policy";
import { createSection } from "@/lib/content/section";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { Metadata } from "next";

const cookiePolicy = createSection({ slug: slugs.cookiePolicy });

export async function generateMetadata(): Promise<Metadata> {
    const { frontmatter } = cookiePolicy.single()!;

    return createMetadata({
        author: siteMetadata.author,
        title: titleFor(frontmatter.title),
        description: frontmatter.description,
        slug: slugs.cookiePolicy,
        imageUrl: frontmatter.image,
        ogPageType: "website",
        keywords: frontmatter.tags,
    });
}

export default function CookiePolicyPage() {
    return <CookiePolicy />;
}
