import "highlight.js/styles/tokyo-night-dark.css";
import "katex/dist/katex.min.css";

import { ReadingContentPage } from "@/components/features/content/reading-content-page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { tracking } from "@/types/configuration/tracking";
import { FC, PropsWithChildren } from "react";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { Content } from "@/types/content/content";

interface DsaProps {
    roadmap: Content;
}

export const Roadmap: FC<PropsWithChildren<DsaProps>> = async ({ roadmap }) => {
    const { default: RoadmapContent } = await import(`@/content/data-structures-and-algorithms/roadmap/content.mdx`);

    return (
        <ReadingContentPage
            author={siteMetadata.author}
            trackingCategory={tracking.category.data_structures_and_algorithms}
        >
            <RoadmapContent />
            <JsonLd
                type="CollectionPage"
                url={`${siteMetadata.siteUrl}${roadmap.slug.formatted}`}
                imageUrl={roadmap.frontmatter.image}
                title={roadmap.frontmatter.title}
                description={roadmap.frontmatter.description}
                keywords={roadmap.frontmatter.tags}
            />
        </ReadingContentPage>
    );
};
