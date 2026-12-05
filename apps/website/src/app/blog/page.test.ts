import { describe, it, expect, vi } from "vitest";

vi.mock("@/app/blog/posts/[page]/page", () => ({ default: vi.fn() }));

import { metadata as pageMetadata } from "./page";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { slugs } from "@/types/configuration/slug";

describe("Blog home page metadata", () => {
    it("has a title of its own that ends with the site name", async () => {
        const metadata = pageMetadata;

        expect(metadata.title).toBe("Blog | Chicio Coding");
        expect(metadata.title).not.toBe(siteMetadata.title);
    });

    it("has a description of its own, short enough to show in a result snippet", async () => {
        const metadata = pageMetadata;

        expect(typeof metadata.description).toBe("string");
        expect(metadata.description).not.toBe(siteMetadata.description);
        expect(metadata.description!.length).toBeLessThanOrEqual(160);
        expect(metadata.openGraph?.description).toBe(metadata.description);
    });

    it("points the canonical URL at the page itself", async () => {
        const metadata = pageMetadata;

        expect(metadata.alternates?.canonical).toBe(slugs.blog.home);
    });
});
