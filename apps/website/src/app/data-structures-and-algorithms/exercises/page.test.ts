import { describe, it, expect, vi } from "vitest";

vi.mock("@/components/content/data-structures-and-algorithms/exercises", () => ({ Exercises: vi.fn() }));

import { generateMetadata } from "./page";
import { dsaExercisesList } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

describe("DSA exercises page generateMetadata", () => {
    it("has a title of its own that ends with the site name", async () => {
        const metadata = await generateMetadata();

        expect(metadata.title).toBe("DSA exercises | Chicio Coding");
        expect(metadata.title).not.toBe(siteMetadata.title);
    });

    it("uses the description from the page's own frontmatter, short enough to show in a result snippet", async () => {
        const metadata = await generateMetadata();

        expect(metadata.description).toBe(dsaExercisesList.single()!.frontmatter.description);
        expect(metadata.description).not.toBe(siteMetadata.description);
        expect(metadata.description!.length).toBeLessThanOrEqual(160);
        expect(metadata.openGraph?.description).toBe(metadata.description);
    });

    it("points the canonical URL at the page itself", async () => {
        const metadata = await generateMetadata();

        expect(metadata.alternates?.canonical).toBe(slugs.dataStructuresAndAlgorithms.exercises);
    });
});
