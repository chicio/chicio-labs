import { describe, it, expect } from "vitest";
import {
    isPersonUserAgent,
    isSameOriginRequest,
    isWithinBodyLimit,
    pageViewBodyMaxBytes,
    parsePageViewPath,
} from "./page-view-request";

const headers = (entries: Record<string, string>) => new Headers(entries);

describe("page-view-request", () => {
    describe("isSameOriginRequest", () => {
        const host = "www.fabrizioduroni.it";

        it("accepts a request whose Origin is this host", () => {
            expect(isSameOriginRequest(headers({ origin: `https://${host}`, host }))).toBe(true);
        });

        it("accepts it when Sec-Fetch-Site says same-origin", () => {
            expect(
                isSameOriginRequest(headers({ origin: `https://${host}`, host, "sec-fetch-site": "same-origin" })),
            ).toBe(true);
        });

        it("refuses a request without an Origin, which only a script sends", () => {
            expect(isSameOriginRequest(headers({ host }))).toBe(false);
        });

        it("refuses a request whose Origin is another host", () => {
            expect(isSameOriginRequest(headers({ origin: "https://example.com", host }))).toBe(false);
        });

        it("refuses a request whose Origin is not a URL", () => {
            expect(isSameOriginRequest(headers({ origin: "null", host }))).toBe(false);
        });

        it("refuses a request without a Host", () => {
            expect(isSameOriginRequest(headers({ origin: `https://${host}` }))).toBe(false);
        });

        it.each(["cross-site", "same-site", "none"])("refuses Sec-Fetch-Site %s", (site) => {
            expect(isSameOriginRequest(headers({ origin: `https://${host}`, host, "sec-fetch-site": site }))).toBe(
                false,
            );
        });
    });

    describe("isWithinBodyLimit", () => {
        it("accepts a request that declares no length", () => {
            expect(isWithinBodyLimit(null)).toBe(true);
        });

        it("accepts a body of exactly the limit", () => {
            expect(isWithinBodyLimit(String(pageViewBodyMaxBytes))).toBe(true);
        });

        it("refuses a body over the limit", () => {
            expect(isWithinBodyLimit(String(pageViewBodyMaxBytes + 1))).toBe(false);
        });

        it("refuses a length that is not a number", () => {
            expect(isWithinBodyLimit("lots")).toBe(false);
        });
    });

    describe("parsePageViewPath", () => {
        it("returns a path that starts with a slash", () => {
            expect(parsePageViewPath("/blog/stats")).toBe("/blog/stats");
        });

        it("returns the root path", () => {
            expect(parsePageViewPath("/")).toBe("/");
        });

        it.each([
            ["an empty body", ""],
            ["a relative path", "blog/stats"],
            ["a full URL", "https://www.fabrizioduroni.it/blog"],
            ["a query string", "/blog?utm_source=x"],
            ["a fragment", "/blog#top"],
        ])("refuses %s", (_, body) => {
            expect(parsePageViewPath(body)).toBeUndefined();
        });

        it("refuses a body over the size limit, measured in bytes", () => {
            expect(parsePageViewPath(`/${"é".repeat(pageViewBodyMaxBytes / 2)}`)).toBeUndefined();
        });

        it("accepts a body of exactly the size limit", () => {
            expect(parsePageViewPath(`/${"a".repeat(pageViewBodyMaxBytes - 1)}`)).toBeDefined();
        });
    });

    describe("isPersonUserAgent", () => {
        const chrome =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

        it("accepts a browser", () => {
            expect(isPersonUserAgent(chrome)).toBe(true);
        });

        it.each([null, ""])("refuses a request with no user agent (%j)", (userAgent) => {
            expect(isPersonUserAgent(userAgent)).toBe(false);
        });

        it.each([
            "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
            "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
            "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
            "Lighthouse HeadlessChrome",
        ])("refuses a known crawler (%s)", (userAgent) => {
            expect(isPersonUserAgent(userAgent)).toBe(false);
        });

        it.each([
            "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
            "Mozilla/5.0 (Macintosh) Claude-User/1.0 Chrome/130.0.0.0 Safari/537.36",
        ])("refuses a named Agent Family, already counted as an Agent Fetch (%s)", (userAgent) => {
            expect(isPersonUserAgent(userAgent)).toBe(false);
        });
    });
});
