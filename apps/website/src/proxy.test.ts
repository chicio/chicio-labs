import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockTrackAgentFetch, mockNextResponseRewrite, mockNextResponseNext } = vi.hoisted(() => ({
    mockTrackAgentFetch: vi.fn(),
    mockNextResponseRewrite: vi.fn(),
    mockNextResponseNext: vi.fn(),
}));

vi.mock("@/lib/tracking/measurement-protocol", () => ({
    trackAgentFetch: mockTrackAgentFetch,
}));

vi.mock("next/server", async () => {
    const actual = await vi.importActual<typeof import("next/server")>("next/server");
    return {
        ...actual,
        NextResponse: {
            ...actual.NextResponse,
            rewrite: mockNextResponseRewrite,
            next: mockNextResponseNext,
        },
    };
});

import { proxy } from "./proxy";
import { NextFetchEvent, NextRequest } from "next/server";

const chatGptUser = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0";
const browser = "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

function makeRequest(pathname: string, accept: string = "", userAgent: string = browser): NextRequest {
    const url = `https://www.fabrizioduroni.it${pathname}`;
    const headers: Record<string, string> = { "user-agent": userAgent };
    if (accept) {
        headers.accept = accept;
    }
    return new NextRequest(url, { headers });
}

describe("proxy", () => {
    const waitUntil = vi.fn();
    const event = { waitUntil } as unknown as NextFetchEvent;

    beforeEach(() => {
        vi.clearAllMocks();
        mockNextResponseRewrite.mockReturnValue({ type: "rewrite" });
        mockNextResponseNext.mockReturnValue({ type: "next" });
        mockTrackAgentFetch.mockReturnValue(Promise.resolve());
    });

    describe("when Accept header includes text/markdown", () => {
        it("records an Agent Fetch for the request pathname, kept alive through waitUntil", () => {
            const pending = Promise.resolve();
            mockTrackAgentFetch.mockReturnValue(pending);

            proxy(makeRequest("/blog/post/2024/01/01/my-post", "text/markdown", "curl/8.4.0"), event);

            expect(mockTrackAgentFetch).toHaveBeenCalledWith({
                pagePath: "/blog/post/2024/01/01/my-post",
                family: { name: "curl", purpose: "tool" },
                representation: "markdown",
                userAgent: "curl/8.4.0",
            });
            expect(waitUntil).toHaveBeenCalledWith(pending);
        });

        it("records an unknown client as the Other family", () => {
            proxy(makeRequest("/about-me", "text/markdown", "SomethingNew/1.0"), event);

            expect(mockTrackAgentFetch).toHaveBeenCalledWith(
                expect.objectContaining({ family: { name: "Other", purpose: "tool" }, representation: "markdown" }),
            );
        });

        it("records the named family when an AI agent asks for Markdown", () => {
            proxy(makeRequest("/blog", "text/markdown", chatGptUser), event);

            expect(mockTrackAgentFetch).toHaveBeenCalledWith(
                expect.objectContaining({ family: { name: "ChatGPT-User", purpose: "user" } }),
            );
        });

        it("rewrites the URL to prepend /markdown", () => {
            proxy(makeRequest("/about-me", "text/markdown"), event);

            expect(mockNextResponseRewrite).toHaveBeenCalledTimes(1);
            const rewrittenUrl = mockNextResponseRewrite.mock.calls[0][0] as { pathname: string };
            expect(rewrittenUrl.pathname).toBe("/markdown/about-me");
        });

        it("also handles Accept headers with quality values (q=...)", () => {
            proxy(makeRequest("/blog", "text/html, text/markdown;q=0.9"), event);

            expect(mockNextResponseRewrite).toHaveBeenCalledTimes(1);
        });
    });

    describe("when Accept header does not include text/markdown", () => {
        it("records an Agent Fetch for the HTML of a page requested by a named AI agent", () => {
            proxy(makeRequest("/blog", "text/html", chatGptUser), event);

            expect(mockTrackAgentFetch).toHaveBeenCalledWith({
                pagePath: "/blog",
                family: { name: "ChatGPT-User", purpose: "user" },
                representation: "html",
                userAgent: chatGptUser,
            });
            expect(waitUntil).toHaveBeenCalledTimes(1);
        });

        it("still serves the HTML to a named AI agent", () => {
            proxy(makeRequest("/blog", "text/html", chatGptUser), event);

            expect(mockNextResponseNext).toHaveBeenCalledTimes(1);
            expect(mockNextResponseRewrite).not.toHaveBeenCalled();
        });

        it("records nothing for a browser", () => {
            proxy(makeRequest("/blog", "text/html"), event);

            expect(mockTrackAgentFetch).not.toHaveBeenCalled();
            expect(waitUntil).not.toHaveBeenCalled();
        });

        it("records nothing for a classic search crawler", () => {
            proxy(makeRequest("/blog", "text/html", "Mozilla/5.0 (compatible; Googlebot/2.1)"), event);

            expect(mockTrackAgentFetch).not.toHaveBeenCalled();
        });

        it("records nothing for a generic HTTP client fetching HTML", () => {
            proxy(makeRequest("/blog", "text/html", "curl/8.4.0"), event);

            expect(mockTrackAgentFetch).not.toHaveBeenCalled();
        });

        it("calls NextResponse.next() for text/html requests", () => {
            proxy(makeRequest("/blog", "text/html"), event);

            expect(mockNextResponseNext).toHaveBeenCalledTimes(1);
            expect(mockNextResponseRewrite).not.toHaveBeenCalled();
        });

        it("calls NextResponse.next() when Accept header is absent", () => {
            proxy(makeRequest("/blog"), event);

            expect(mockNextResponseNext).toHaveBeenCalledTimes(1);
        });
    });
});
