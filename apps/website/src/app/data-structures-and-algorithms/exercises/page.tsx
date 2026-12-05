import { Exercises } from "@/components/content/data-structures-and-algorithms/exercises";
import { dsaExercisesList } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { createMetadata } from "@/lib/seo/seo";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

export const metadata = createMetadata({
    author: siteMetadata.author,
    title: `DSA exercises | ${siteMetadata.brand}`,
    description: "The exercises of the DSA course: practice problems for every topic, with solutions and visualizers.",
    slug: slugs.dataStructuresAndAlgorithms.exercises,
    imageUrl: siteMetadata.featuredImage,
    ogPageType: "website",
});

export default async function ExercisesPage() {
    const exercises = dsaExercisesList.single()!;

    return <Exercises exercises={exercises} />;
}
