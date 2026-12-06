import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sendPageView } from "./send-page-view";

describe("sendPageView", () => {
    const mockSendBeacon = vi.fn();
    const mockFetch = vi.fn();

    beforeEach(() => {
        mockSendBeacon.mockReset();
        mockFetch.mockReset();
        mockFetch.mockResolvedValue({ ok: true });
        vi.stubGlobal("navigator", { sendBeacon: mockSendBeacon });
        vi.stubGlobal("fetch", mockFetch);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("beacons the path alone, as a plain text body, to the endpoint", () => {
        mockSendBeacon.mockReturnValue(true);

        sendPageView("/blog/stats");

        expect(mockSendBeacon).toHaveBeenCalledOnce();
        expect(mockSendBeacon).toHaveBeenCalledWith("/api/page-view", "/blog/stats");
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it("falls back to a keepalive fetch when the beacon refuses the request", () => {
        mockSendBeacon.mockReturnValue(false);

        sendPageView("/blog/stats");

        expect(mockFetch).toHaveBeenCalledWith("/api/page-view", {
            method: "POST",
            headers: { "Content-Type": "text/plain" },
            body: "/blog/stats",
            keepalive: true,
        });
    });

    it("falls back to a keepalive fetch when the browser has no sendBeacon", () => {
        vi.stubGlobal("navigator", {});

        sendPageView("/blog/stats");

        expect(mockFetch).toHaveBeenCalledOnce();
    });

    it("never throws when the fallback fetch fails", async () => {
        mockSendBeacon.mockReturnValue(false);
        mockFetch.mockRejectedValue(new Error("offline"));

        expect(() => sendPageView("/blog/stats")).not.toThrow();
        await Promise.resolve();
    });
});
