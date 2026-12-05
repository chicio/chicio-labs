import { describe, it, expect, vi } from "vitest";

const { mockBuildSitemap } = vi.hoisted(() => ({ mockBuildSitemap: vi.fn() }));

vi.mock("@/lib/sitemap/sitemap-urls", () => ({ buildSitemap: mockBuildSitemap }));

import sitemap from "./sitemap";

describe("sitemap", () => {
    it("serves the URLs the shared builder produces", () => {
        const urls = [{ url: "https://www.fabrizioduroni.it/blog" }];
        mockBuildSitemap.mockReturnValue(urls);

        expect(sitemap()).toBe(urls);
    });
});
