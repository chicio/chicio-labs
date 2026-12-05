import { Chat } from "@/components/content/chat/chat";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

export const metadata = {
    ...createMetadata({
        author: siteMetadata.author,
        title: titleFor("Chat"),
        description: "Ask the AI assistant about Fabrizio Duroni's Posts, projects and work.",
        slug: slugs.chat,
        imageUrl: siteMetadata.featuredImage,
        ogPageType: "website",
    }),
    robots: { index: false, follow: false },
};

export default function ChatInterface() {
    return <Chat />;
}
