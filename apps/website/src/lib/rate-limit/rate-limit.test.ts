import { describe, it, expect, vi, beforeEach } from "vitest";

const {
    mockGetValueFor,
    mockIncrementValueByOneFor,
    mockSetExpirationFor,
    mockSetExpirationIfNoneFor,
    mockSetValueFor,
} = vi.hoisted(() => ({
    mockGetValueFor: vi.fn(),
    mockIncrementValueByOneFor: vi.fn(),
    mockSetExpirationFor: vi.fn(),
    mockSetExpirationIfNoneFor: vi.fn(),
    mockSetValueFor: vi.fn(),
}));

vi.mock("../upstash/upstash-redis", () => ({
    getValueFor: mockGetValueFor,
    incrementValueByOneFor: mockIncrementValueByOneFor,
    setExpirationFor: mockSetExpirationFor,
    setExpirationIfNoneFor: mockSetExpirationIfNoneFor,
    setValueFor: mockSetValueFor,
}));

import { checkRateLimitFor, incrementRateLimit } from "./rate-limit";

describe("rate-limit", () => {
    describe("checkRateLimitFor", () => {
        beforeEach(() => {
            vi.clearAllMocks();
        });

        it("allows request when no prior submissions exist", async () => {
            mockGetValueFor.mockResolvedValue(null);
            const result = await checkRateLimitFor("127.0.0.1");
            expect(result.success).toBe(true);
        });

        it("blocks request when throttle window has not expired (10s ago)", async () => {
            const recentTimestamp = Date.now() - 10_000;
            mockGetValueFor.mockResolvedValue(recentTimestamp);

            const result = await checkRateLimitFor("127.0.0.1");
            expect(result.success).toBe(false);
            expect(result.error).toMatch(/wait \d+ seconds/i);
        });

        it("allows request when throttle window has fully expired (2 min ago)", async () => {
            const oldTimestamp = Date.now() - 120_000;
            // First call: throttle key → old timestamp (expired throttle)
            // Second call: rate limit key → count 1 (below limit)
            mockGetValueFor.mockResolvedValueOnce(oldTimestamp).mockResolvedValueOnce(1);

            const result = await checkRateLimitFor("127.0.0.1");
            expect(result.success).toBe(true);
        });

        it("blocks request when daily limit of 5 is reached", async () => {
            // First call: throttle key → null (no throttle)
            // Second call: rate limit key → 5 (at limit)
            mockGetValueFor.mockResolvedValueOnce(null).mockResolvedValueOnce(5);

            const result = await checkRateLimitFor("127.0.0.1");
            expect(result.success).toBe(false);
            expect(result.error).toMatch(/daily/i);
        });

        it("fails open when redis throws", async () => {
            mockGetValueFor.mockRejectedValue(new Error("Redis unavailable"));
            const result = await checkRateLimitFor("127.0.0.1");
            expect(result.success).toBe(true);
        });
    });

    describe("incrementRateLimit", () => {
        beforeEach(() => {
            vi.clearAllMocks();
            mockIncrementValueByOneFor.mockResolvedValue(1);
            mockSetExpirationFor.mockResolvedValue(undefined);
            mockSetExpirationIfNoneFor.mockResolvedValue(undefined);
            mockSetValueFor.mockResolvedValue(undefined);
        });

        it("increments the rate limit counter for the identifier", async () => {
            await incrementRateLimit("127.0.0.1");
            expect(mockIncrementValueByOneFor).toHaveBeenCalledWith("rate_limit:127.0.0.1");
        });

        it("asks for the window expiry with NX on the first increment", async () => {
            mockIncrementValueByOneFor.mockResolvedValue(1);
            await incrementRateLimit("127.0.0.1");
            expect(mockSetExpirationIfNoneFor).toHaveBeenCalledWith("rate_limit:127.0.0.1", 86400);
        });

        it("heals a window whose first EXPIRE failed by asking again on the next increment", async () => {
            vi.spyOn(console, "log").mockImplementation(() => {});
            mockIncrementValueByOneFor.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
            mockSetExpirationIfNoneFor.mockRejectedValueOnce(new Error("EXPIRE failed"));

            await incrementRateLimit("127.0.0.1");
            await incrementRateLimit("127.0.0.1");

            expect(mockSetExpirationIfNoneFor).toHaveBeenCalledTimes(2);
            expect(mockSetExpirationIfNoneFor).toHaveBeenLastCalledWith("rate_limit:127.0.0.1", 86400);
        });

        it("does not resolve until both writes have settled", async () => {
            let finishCount!: () => void;
            let finishThrottle!: () => void;
            mockIncrementValueByOneFor.mockReturnValue(
                new Promise<number>((resolve) => {
                    finishCount = () => resolve(1);
                }),
            );
            mockSetValueFor.mockReturnValue(
                new Promise<void>((resolve) => {
                    finishThrottle = () => resolve();
                }),
            );
            let resolved = false;

            const pending = incrementRateLimit("127.0.0.1").then(() => {
                resolved = true;
            });

            await new Promise((r) => setTimeout(r, 0));
            expect(resolved).toBe(false);

            finishThrottle();
            await new Promise((r) => setTimeout(r, 0));
            expect(resolved).toBe(false);

            finishCount();
            await pending;
            expect(resolved).toBe(true);
        });

        it("fails open when a write rejects, without an unhandled rejection", async () => {
            const log = vi.spyOn(console, "log").mockImplementation(() => {});
            const unhandled = vi.fn();
            process.on("unhandledRejection", unhandled);
            mockIncrementValueByOneFor.mockRejectedValue(new Error("Redis unavailable"));
            mockSetValueFor.mockRejectedValue(new Error("Redis unavailable"));

            try {
                await expect(incrementRateLimit("127.0.0.1")).resolves.toBeUndefined();
                await new Promise((r) => setTimeout(r, 10));

                expect(unhandled).not.toHaveBeenCalled();
                expect(log).toHaveBeenCalledWith("Rate limit increment failed:", expect.any(Error));
            } finally {
                process.off("unhandledRejection", unhandled);
                log.mockRestore();
            }
        });

        it("records the throttle timestamp", async () => {
            await incrementRateLimit("127.0.0.1");
            expect(mockSetValueFor).toHaveBeenCalledWith("throttle:127.0.0.1", expect.any(Number), 60);
        });
    });
});
