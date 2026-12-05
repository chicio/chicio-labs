import { Exercises } from "@/components/content/data-structures-and-algorithms/exercises";
import { dsaExercisesList } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { createMetadata } from "@/lib/seo/seo";
import { titleFor } from "@/lib/seo/page-title";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";
import { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
    const { frontmatter } = dsaExercisesList.single()!;

    return createMetadata({
        author: siteMetadata.author,
        title: titleFor("DSA exercises"),
        description: frontmatter.description,
        slug: slugs.dataStructuresAndAlgorithms.exercises,
        imageUrl: siteMetadata.featuredImage,
        ogPageType: "website",
    });
}

export default async function ExercisesPage() {
    const exercises = dsaExercisesList.single()!;

    return <Exercises exercises={exercises} />;
}
