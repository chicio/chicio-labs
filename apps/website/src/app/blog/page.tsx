import BlogHomePage from "@/app/blog/posts/[page]/page";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

export const metadata = createMetadata({
    author: siteMetadata.author,
    title: titleFor("Blog"),
    description:
        "Every Post on Fabrizio Duroni's blog, newest first: mobile, web and backend development, computer graphics and AI-assisted coding.",
    slug: slugs.blog.home,
    imageUrl: siteMetadata.featuredImage,
    ogPageType: "website",
});

export default async function BlogHome() {
    const params = Promise.resolve({ page: "1" });
    return <BlogHomePage params={params} />;
}
