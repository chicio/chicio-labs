import { describe, it, expect, vi } from "vitest";

vi.mock("@/components/content/blog/blog-generic-post-list-page-template", () => ({
    BlogGenericPostListPageTemplate: vi.fn(),
}));

import { generateMetadata } from "./page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

describe("Blog tag page generateMetadata", () => {
    it("has a title of its own that ends with the site name", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ tag: "react-native" }) });

        expect(metadata.title).toBe("Posts tagged react native | Chicio Coding");
        expect(metadata.title).not.toBe(siteMetadata.title);
    });

    it("has a description of its own, short enough to show in a result snippet", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ tag: "react-native" }) });

        expect(typeof metadata.description).toBe("string");
        expect(metadata.description).not.toBe(siteMetadata.description);
        expect(metadata.description!.length).toBeLessThanOrEqual(160);
        expect(metadata.openGraph?.description).toBe(metadata.description);
    });

    it("points the canonical URL at the page itself", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ tag: "react-native" }) });

        expect(metadata.alternates?.canonical).toBe("/blog/tag/react-native/");
    });
});
