import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { trackAgentFetch, trackAnonymousPageView } from "./measurement-protocol";

interface SentBody {
    client_id: string;
    events: { name: string; params: Record<string, unknown> }[];
}

describe("trackAgentFetch", () => {
    const mockFetch = vi.fn();
    const agentFetch = {
        pagePath: "/blog/post/2024/01/01/my-post",
        family: { name: "ChatGPT-User", purpose: "user" as const },
        representation: "html" as const,
        userAgent: "Mozilla/5.0 ChatGPT-User/1.0",
        now: new Date("2026-12-05T23:59:59Z"),
    };

    const sentBody = () => {
        const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
        return JSON.parse(init.body as string) as SentBody;
    };

    beforeEach(() => {
        mockFetch.mockReset();
        vi.stubGlobal("fetch", mockFetch);
        mockFetch.mockResolvedValue({ ok: true });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    describe("when GOOGLE_ANALYTICS_API_SECRET is absent", () => {
        it("does not call fetch", async () => {
            vi.stubEnv("GOOGLE_ANALYTICS_API_SECRET", "");

            await trackAgentFetch(agentFetch);

            expect(mockFetch).not.toHaveBeenCalled();
        });
    });

    describe.each(["development", "preview", ""])("when VERCEL_ENV is %j", (environment) => {
        it("does not call fetch even with the secret present", async () => {
            vi.stubEnv("GOOGLE_ANALYTICS_API_SECRET", "test-secret");
            vi.stubEnv("VERCEL_ENV", environment);

            await trackAgentFetch(agentFetch);

            expect(mockFetch).not.toHaveBeenCalled();
        });
    });

    describe("when GOOGLE_ANALYTICS_API_SECRET is present", () => {
        beforeEach(() => {
            vi.stubEnv("GOOGLE_ANALYTICS_API_SECRET", "test-secret");
            vi.stubEnv("VERCEL_ENV", "production");
        });

        it("calls fetch with the GA Measurement Protocol endpoint", async () => {
            await trackAgentFetch(agentFetch);

            expect(mockFetch).toHaveBeenCalledOnce();
            const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
            expect(url).toContain("google-analytics.com/mp/collect");
            expect(url).toContain("measurement_id=G-B992TEM300");
            expect(url).toContain("api_secret=test-secret");
        });

        it("sends a POST with an agent_fetch event carrying the family, purpose and representation", async () => {
            await trackAgentFetch(agentFetch);

            const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
            expect(init.method).toBe("POST");
            const [event] = sentBody().events;
            expect(event.name).toBe("agent_fetch");
            expect(event.params).toMatchObject({
                page_location: "https://www.fabrizioduroni.it/blog/post/2024/01/01/my-post",
                page_title: "/blog/post/2024/01/01/my-post",
                agent_family: "ChatGPT-User",
                agent_purpose: "user",
                representation: "html",
                agent_user_agent: "Mozilla/5.0 ChatGPT-User/1.0",
            });
            expect(event.params).not.toHaveProperty("content_type");
        });

        it("truncates the raw user agent to 100 characters", async () => {
            await trackAgentFetch({ ...agentFetch, userAgent: "x".repeat(250) });

            expect(sentBody().events[0].params.agent_user_agent).toBe("x".repeat(100));
        });

        it("uses one client id per Agent Family per UTC day", async () => {
            await trackAgentFetch(agentFetch);

            expect(sentBody().client_id).toBe("agent.chatgpt-user.20261205");
        });

        it("changes the client id when the UTC day changes", async () => {
            await trackAgentFetch({ ...agentFetch, now: new Date("2026-12-06T00:00:01Z") });

            expect(sentBody().client_id).toBe("agent.chatgpt-user.20261206");
        });

        it("sends the UTC date as session id with a minimal engagement time", async () => {
            await trackAgentFetch(agentFetch);

            const { params } = sentBody().events[0];
            expect(params.session_id).toBe(20261205);
            expect(params.engagement_time_msec).toBe(1);
        });

        it("builds a stable client id for a family with punctuation in its name", async () => {
            await trackAgentFetch({ ...agentFetch, family: { name: "Go-http-client", purpose: "tool" } });

            expect(sentBody().client_id).toBe("agent.go-http-client.20261205");
        });

        it("settles only after the Measurement Protocol request settles, so waitUntil keeps it alive", async () => {
            let finishRequest: (response: { ok: boolean }) => void = () => {};
            mockFetch.mockReturnValueOnce(
                new Promise((resolve) => {
                    finishRequest = resolve;
                }),
            );
            const settled = vi.fn();

            const tracking = trackAgentFetch(agentFetch).then(settled);
            await Promise.resolve();
            await new Promise((resolve) => setTimeout(resolve, 0));

            expect(mockFetch).toHaveBeenCalledOnce();
            expect(settled).not.toHaveBeenCalled();

            finishRequest({ ok: true });
            await tracking;

            expect(settled).toHaveBeenCalledOnce();
        });

        it("does not throw when fetch rejects", async () => {
            mockFetch.mockRejectedValueOnce(new Error("network error"));

            await expect(trackAgentFetch(agentFetch)).resolves.toBeUndefined();
        });
    });
});

describe("trackAnonymousPageView", () => {
    const mockFetch = vi.fn();
    const pageView = { pagePath: "/blog/stats", now: new Date("2026-12-05T23:59:59Z") };

    const sentBody = () => {
        const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
        return JSON.parse(init.body as string) as SentBody;
    };

    beforeEach(() => {
        mockFetch.mockReset();
        vi.stubGlobal("fetch", mockFetch);
        mockFetch.mockResolvedValue({ ok: true });
        vi.stubEnv("GOOGLE_ANALYTICS_API_SECRET", "test-secret");
        vi.stubEnv("VERCEL_ENV", "production");
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
    });

    describe("what stops it", () => {
        it("sends nothing without the API secret", async () => {
            vi.stubEnv("GOOGLE_ANALYTICS_API_SECRET", "");

            await trackAnonymousPageView(pageView);

            expect(mockFetch).not.toHaveBeenCalled();
        });

        it.each(["development", "preview", ""])("sends nothing when VERCEL_ENV is %j", async (environment) => {
            vi.stubEnv("VERCEL_ENV", environment);

            await trackAnonymousPageView(pageView);

            expect(mockFetch).not.toHaveBeenCalled();
        });
    });

    describe("what it sends", () => {
        it("posts to the Measurement Protocol endpoint of the Website's property", async () => {
            await trackAnonymousPageView(pageView);

            const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
            expect(url).toContain("google-analytics.com/mp/collect");
            expect(url).toContain("measurement_id=G-B992TEM300");
            expect(url).toContain("api_secret=test-secret");
            expect(init.method).toBe("POST");
        });

        it("sends one page_view with the page location, the path as title and the anonymous content type", async () => {
            await trackAnonymousPageView(pageView);

            const { events } = sentBody();
            expect(events).toHaveLength(1);
            expect(events[0].name).toBe("page_view");
            expect(events[0].params).toEqual({
                page_location: "https://www.fabrizioduroni.it/blog/stats",
                page_title: "/blog/stats",
                content_type: "anonymous",
                engagement_time_msec: 1,
            });
        });

        it("uses one client id per UTC day, shared by every visitor", async () => {
            await trackAnonymousPageView(pageView);

            expect(sentBody().client_id).toBe("anonymous.20261205");
        });

        it("changes the client id when the UTC day changes", async () => {
            await trackAnonymousPageView({ ...pageView, now: new Date("2026-12-06T00:00:01Z") });

            expect(sentBody().client_id).toBe("anonymous.20261206");
        });

        it("starts no session", async () => {
            await trackAnonymousPageView(pageView);

            expect(sentBody().events[0].params).not.toHaveProperty("session_id");
        });

        it("carries nothing that identifies the visitor", async () => {
            await trackAnonymousPageView(pageView);

            const body = JSON.stringify(sentBody());
            expect(body).not.toMatch(/user_agent|ip_override|geo|device|user_id/);
        });
    });

    describe("settling", () => {
        it("settles only after the Measurement Protocol request settles, so after() keeps it alive", async () => {
            let finishRequest: (response: { ok: boolean }) => void = () => {};
            mockFetch.mockReturnValueOnce(
                new Promise((resolve) => {
                    finishRequest = resolve;
                }),
            );
            const settled = vi.fn();

            const tracking = trackAnonymousPageView(pageView).then(settled);
            await new Promise((resolve) => setTimeout(resolve, 0));

            expect(settled).not.toHaveBeenCalled();

            finishRequest({ ok: true });
            await tracking;

            expect(settled).toHaveBeenCalledOnce();
        });

        it("does not throw when fetch rejects", async () => {
            mockFetch.mockRejectedValueOnce(new Error("network error"));

            await expect(trackAnonymousPageView(pageView)).resolves.toBeUndefined();
        });
    });
});
