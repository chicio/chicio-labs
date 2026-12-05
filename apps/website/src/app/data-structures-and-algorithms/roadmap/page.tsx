import { Roadmap } from "@/components/content/data-structures-and-algorithms/roadmap";
import { dsaRoadmap } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

export const metadata = createMetadata({
    author: siteMetadata.author,
    title: titleFor("DSA roadmap"),
    description:
        "The roadmap of the complete DSA course: data structures, algorithms and problem-solving patterns, in learning order.",
    slug: slugs.dataStructuresAndAlgorithms.roadmap,
    imageUrl: siteMetadata.featuredImage,
    ogPageType: "website",
});

export default async function RoadmapPage() {
    const roadmap = dsaRoadmap.single()!;

    return <Roadmap roadmap={roadmap} />;
}
