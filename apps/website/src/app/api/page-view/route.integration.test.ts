import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockAfter, mockIsWithinPageViewLimit, mockTrackAnonymousPageView } = vi.hoisted(() => {
    // The content cache is a no-op outside production, which makes building the sitemap ~30x slower.
    vi.stubEnv("NODE_ENV", "production");

    return {
        mockAfter: vi.fn(),
        mockIsWithinPageViewLimit: vi.fn(),
        mockTrackAnonymousPageView: vi.fn(),
    };
});

vi.mock("next/server", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/server")>()),
    after: mockAfter,
}));

vi.mock("@/lib/page-view-limit/page-view-limit", () => ({ isWithinPageViewLimit: mockIsWithinPageViewLimit }));
vi.mock("@/lib/tracking/measurement-protocol", () => ({ trackAnonymousPageView: mockTrackAnonymousPageView }));

import { buildSitemap } from "@/lib/sitemap/sitemap-urls";
import { siteMetadata } from "@/types/configuration/site-metadata";
import { POST } from "./route";

const host = "www.fabrizioduroni.it";

const chromeBeaconHeaders = (): Record<string, string> => ({
    host,
    origin: `https://${host}`,
    "content-type": "text/plain;charset=UTF-8",
    "sec-fetch-site": "same-origin",
    "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36",
    "x-forwarded-for": "203.0.113.7",
});

const beacon = async (path: string, headers: Record<string, string> = chromeBeaconHeaders()) => {
    const response = await POST(
        new NextRequest(`https://${host}/api/page-view`, { method: "POST", headers, body: path }),
    );

    for (const [callback] of mockAfter.mock.calls) {
        await callback();
    }

    return response;
};

const aPostPathFromTheSitemap = () => {
    const postUrl = buildSitemap().find((entry) => entry.url.includes("/blog/post/"));

    if (!postUrl) {
        throw new Error("The sitemap has no Post");
    }

    return postUrl.url.replace(siteMetadata.siteUrl, "");
};

describe("POST /api/page-view, with the real checks", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockIsWithinPageViewLimit.mockResolvedValue(true);
        mockTrackAnonymousPageView.mockResolvedValue(undefined);
    });

    it("counts a Post a real Chrome beacon asks for", async () => {
        const path = aPostPathFromTheSitemap();

        const response = await beacon(path);

        expect(response.status).toBe(204);
        expect(mockTrackAnonymousPageView).toHaveBeenCalledOnce();
        expect(mockTrackAnonymousPageView).toHaveBeenCalledWith({ pagePath: path });
    });

    it("counts /chat, which robots.txt keeps out of the sitemap", async () => {
        const response = await beacon("/chat");

        expect(response.status).toBe(204);
        expect(mockTrackAnonymousPageView).toHaveBeenCalledWith({ pagePath: "/chat" });
    });

    it("does not count /offline", async () => {
        const response = await beacon("/offline");

        expect(response.status).toBe(204);
        expect(mockTrackAnonymousPageView).not.toHaveBeenCalled();
    });

    it("does not count Googlebot", async () => {
        const response = await beacon(aPostPathFromTheSitemap(), {
            ...chromeBeaconHeaders(),
            "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
        });

        expect(response.status).toBe(204);
        expect(mockTrackAnonymousPageView).not.toHaveBeenCalled();
    });
});
