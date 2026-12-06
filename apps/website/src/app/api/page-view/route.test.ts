import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockAfter, mockIsCountablePagePath, mockIsWithinPageViewLimit, mockTrackAnonymousPageView } = vi.hoisted(
    () => ({
        mockAfter: vi.fn(),
        mockIsCountablePagePath: vi.fn(),
        mockIsWithinPageViewLimit: vi.fn(),
        mockTrackAnonymousPageView: vi.fn(),
    }),
);

vi.mock("next/server", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/server")>()),
    after: mockAfter,
}));

vi.mock("@/lib/tracking/countable-page-path", () => ({ isCountablePagePath: mockIsCountablePagePath }));
vi.mock("@/lib/page-view-limit/page-view-limit", () => ({ isWithinPageViewLimit: mockIsWithinPageViewLimit }));
vi.mock("@/lib/tracking/measurement-protocol", () => ({ trackAnonymousPageView: mockTrackAnonymousPageView }));

import { POST } from "./route";

const host = "www.fabrizioduroni.it";
const chrome =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

const validHeaders = (): Record<string, string> => ({
    host,
    origin: `https://${host}`,
    "content-type": "text/plain;charset=UTF-8",
    "user-agent": chrome,
    "x-forwarded-for": "203.0.113.7, 10.0.0.1",
});

const post = (body: string, headers: Record<string, string> = validHeaders()) =>
    POST(new NextRequest(`https://${host}/api/page-view`, { method: "POST", headers, body }));

const runAfterCallbacks = async () => {
    for (const [callback] of mockAfter.mock.calls) {
        await callback();
    }
};

const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });

    return { promise, resolve };
};

const settlesAfter = async (pending: Promise<unknown>) => {
    let settled = false;
    void pending.then(() => {
        settled = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    return () => settled;
};

const expectNothingSent = async () => {
    await runAfterCallbacks();

    expect(mockTrackAnonymousPageView).not.toHaveBeenCalled();
};

describe("POST /api/page-view", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockIsCountablePagePath.mockReturnValue(true);
        mockIsWithinPageViewLimit.mockResolvedValue(true);
        mockTrackAnonymousPageView.mockResolvedValue(undefined);
    });

    describe("a valid request", () => {
        it("answers 204 with no body", async () => {
            const response = await post("/blog/stats");

            expect(response.status).toBe(204);
            expect(await response.text()).toBe("");
        });

        it("sends the Anonymous Page View once, after the response", async () => {
            await post("/blog/stats");

            expect(mockTrackAnonymousPageView).not.toHaveBeenCalled();
            expect(mockAfter).toHaveBeenCalledOnce();

            await runAfterCallbacks();

            expect(mockTrackAnonymousPageView).toHaveBeenCalledOnce();
            expect(mockTrackAnonymousPageView).toHaveBeenCalledWith({ pagePath: "/blog/stats" });
        });

        it("rate limits by the first address of x-forwarded-for", async () => {
            await post("/blog/stats");
            await runAfterCallbacks();

            expect(mockIsWithinPageViewLimit).toHaveBeenCalledWith("203.0.113.7");
        });

        it("checks the path against the real pages", async () => {
            await post("/blog/stats");
            await runAfterCallbacks();

            expect(mockIsCountablePagePath).toHaveBeenCalledWith("/blog/stats");
        });
    });

    describe("keeping the function alive", () => {
        it("returns a promise that settles only after the send settles", async () => {
            const send = deferred<void>();
            mockTrackAnonymousPageView.mockReturnValue(send.promise);

            await post("/blog/stats");
            const [[callback]] = mockAfter.mock.calls;
            const isSettled = await settlesAfter(callback());

            expect(mockTrackAnonymousPageView).toHaveBeenCalledOnce();
            expect(isSettled()).toBe(false);

            send.resolve();
            await new Promise((resolve) => setTimeout(resolve, 0));

            expect(isSettled()).toBe(true);
        });

        it("returns a promise that settles only after the rate limit check settles", async () => {
            const check = deferred<boolean>();
            mockIsWithinPageViewLimit.mockReturnValue(check.promise);

            await post("/blog/stats");
            const [[callback]] = mockAfter.mock.calls;
            const isSettled = await settlesAfter(callback());

            expect(isSettled()).toBe(false);
            expect(mockTrackAnonymousPageView).not.toHaveBeenCalled();

            check.resolve(true);
            await new Promise((resolve) => setTimeout(resolve, 0));

            expect(isSettled()).toBe(true);
            expect(mockTrackAnonymousPageView).toHaveBeenCalledOnce();
        });
    });

    describe("a request that fails a check", () => {
        it("drops a request from another origin, still answering 204", async () => {
            const response = await post("/blog/stats", { ...validHeaders(), origin: "https://example.com" });

            expect(response.status).toBe(204);
            await expectNothingSent();
        });

        it("drops a request without an Origin", async () => {
            const { origin, ...headers } = validHeaders();
            void origin;

            await post("/blog/stats", headers);

            await expectNothingSent();
        });

        it("drops a request whose Sec-Fetch-Site is not same-origin", async () => {
            await post("/blog/stats", { ...validHeaders(), "sec-fetch-site": "cross-site" });

            await expectNothingSent();
        });

        it("drops a body that is not text/plain", async () => {
            await post("/blog/stats", { ...validHeaders(), "content-type": "application/json" });

            await expectNothingSent();
        });

        it("drops a body over 1 KB", async () => {
            const response = await post(`/${"a".repeat(1024)}`);

            expect(response.status).toBe(204);
            await expectNothingSent();
        });

        it("drops a declared length over 1 KB", async () => {
            await post("/blog/stats", { ...validHeaders(), "content-length": "5000" });

            await expectNothingSent();
        });

        it.each([
            ["a path without a leading slash", "blog/stats"],
            ["a path with a query string", "/blog?x=1"],
            ["a path with a fragment", "/blog#top"],
            ["an empty body", ""],
        ])("drops %s", async (_, body) => {
            await post(body);

            await expectNothingSent();
        });

        it("drops a path that is no real page", async () => {
            mockIsCountablePagePath.mockReturnValue(false);

            await post("/wp-login.php");

            await expectNothingSent();
        });

        it("drops a request with no user agent", async () => {
            const { "user-agent": userAgent, ...headers } = validHeaders();
            void userAgent;

            await post("/blog/stats", headers);

            await expectNothingSent();
        });

        it("drops a known crawler", async () => {
            await post("/blog/stats", {
                ...validHeaders(),
                "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
            });

            await expectNothingSent();
        });

        it("drops a named Agent Family, already counted as an Agent Fetch", async () => {
            await post("/blog/stats", { ...validHeaders(), "user-agent": "Mozilla/5.0 ChatGPT-User/1.0" });

            await expectNothingSent();
        });

        it("does not touch the rate limit for a crawler, so a crawler cannot use up a reader's allowance", async () => {
            await post("/blog/stats", {
                ...validHeaders(),
                "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
            });
            await runAfterCallbacks();

            expect(mockIsWithinPageViewLimit).not.toHaveBeenCalled();
        });

        it("drops a request over the rate limit", async () => {
            mockIsWithinPageViewLimit.mockResolvedValue(false);

            await post("/blog/stats");

            await expectNothingSent();
        });

        it("does not touch the rate limit for a request an earlier check dropped", async () => {
            mockIsCountablePagePath.mockReturnValue(false);

            await post("/wp-login.php");
            await runAfterCallbacks();

            expect(mockIsWithinPageViewLimit).not.toHaveBeenCalled();
        });
    });

    describe("when something fails", () => {
        it("still answers 204 when the send rejects", async () => {
            mockTrackAnonymousPageView.mockRejectedValue(new Error("boom"));

            const response = await post("/blog/stats");

            expect(response.status).toBe(204);
            await expect(runAfterCallbacks()).resolves.toBeUndefined();
        });

        it("still answers 204 when the body cannot be read", async () => {
            const request = new NextRequest(`https://${host}/api/page-view`, {
                method: "POST",
                headers: validHeaders(),
                body: "/blog/stats",
            });
            vi.spyOn(request, "text").mockRejectedValue(new Error("aborted"));

            const response = await POST(request);

            expect(response.status).toBe(204);
            await expectNothingSent();
        });
    });
});
