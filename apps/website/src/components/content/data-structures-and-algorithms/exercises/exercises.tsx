import "highlight.js/styles/tokyo-night-dark.css";
import "katex/dist/katex.min.css";

import { ReadingContentPage } from "@/components/features/content/reading-content-page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { tracking } from "@/types/configuration/tracking";
import { FC, PropsWithChildren } from "react";
import { JsonLd } from "@/components/features/seo/jsond-ld";
import { Content } from "@/types/content/content";

interface ExercisesProps {
    exercises: Content;
}

export const Exercises: FC<PropsWithChildren<ExercisesProps>> = async ({ exercises }) => {
    const { default: ExercisesContent } = await import(
        `@/content/data-structures-and-algorithms/exercises/content.mdx`
    );

    return (
        <ReadingContentPage
            author={siteMetadata.author}
            trackingCategory={tracking.category.data_structures_and_algorithms}
        >
            <ExercisesContent />
            <JsonLd
                type="CollectionPage"
                url={`${siteMetadata.siteUrl}${exercises.slug.formatted}`}
                imageUrl={exercises.frontmatter.image}
                title={exercises.frontmatter.title}
                description={exercises.frontmatter.description}
                keywords={exercises.frontmatter.tags}
            />
        </ReadingContentPage>
    );
};
