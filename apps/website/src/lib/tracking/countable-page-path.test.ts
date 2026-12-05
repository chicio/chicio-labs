import { describe, it, expect, vi, beforeEach } from "vitest";
import { siteMetadata } from "@/types/configuration/site-metadata";

const { mockBuildSitemap } = vi.hoisted(() => ({ mockBuildSitemap: vi.fn() }));

vi.mock("@/lib/sitemap/sitemap-urls", () => ({ buildSitemap: mockBuildSitemap }));

describe("isCountablePagePath", () => {
    const url = (path: string) => ({ url: `${siteMetadata.siteUrl}${path}` });

    beforeEach(() => {
        vi.resetModules();
        mockBuildSitemap.mockReset();
        mockBuildSitemap.mockReturnValue([url(""), url("/blog"), url("/blog/post/2024/01/01/my-post")]);
    });

    const load = async () => (await import("./countable-page-path")).isCountablePagePath;

    it("counts the homepage, which the sitemap lists without a slash", async () => {
        expect((await load())("/")).toBe(true);
    });

    it("counts a page of the sitemap", async () => {
        const isCountablePagePath = await load();

        expect(isCountablePagePath("/blog")).toBe(true);
        expect(isCountablePagePath("/blog/post/2024/01/01/my-post")).toBe(true);
    });

    it("counts /chat, a real page robots.txt keeps out of the sitemap", async () => {
        expect((await load())("/chat")).toBe(true);
    });

    it("does not count /offline", async () => {
        expect((await load())("/offline")).toBe(false);
    });

    it("does not count a path that is no page", async () => {
        const isCountablePagePath = await load();

        expect(isCountablePagePath("/wp-login.php")).toBe(false);
        expect(isCountablePagePath("/blog/does-not-exist")).toBe(false);
    });

    it("builds the list once per instance", async () => {
        const isCountablePagePath = await load();

        isCountablePagePath("/blog");
        isCountablePagePath("/chat");
        isCountablePagePath("/offline");

        expect(mockBuildSitemap).toHaveBeenCalledOnce();
    });
});
