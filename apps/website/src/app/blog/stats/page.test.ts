import { describe, it, expect, vi } from "vitest";

vi.mock("@/components/content/blog/blog-stats", () => ({ BlogStats: vi.fn() }));
vi.mock("@/lib/blog-stats/analytics", () => ({ getAnalyticsData: vi.fn() }));

import { generateMetadata } from "./page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

describe("Blog stats page generateMetadata", () => {
    it("has a title of its own that ends with the site name", async () => {
        const metadata = await generateMetadata();

        expect(metadata.title).toBe("Blog stats | Chicio Coding");
        expect(metadata.title).not.toBe(siteMetadata.title);
    });

    it("has a description of its own, short enough to show in a result snippet", async () => {
        const metadata = await generateMetadata();

        expect(typeof metadata.description).toBe("string");
        expect(metadata.description).not.toBe(siteMetadata.description);
        expect(metadata.description!.length).toBeLessThanOrEqual(160);
        expect(metadata.openGraph?.description).toBe(metadata.description);
    });

    it("points the canonical URL at the page itself", async () => {
        const metadata = await generateMetadata();

        expect(metadata.alternates?.canonical).toBe(slugs.blog.stats);
    });
});
