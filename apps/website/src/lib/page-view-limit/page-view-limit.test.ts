import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockIncrementValueByOneFor, mockSetExpirationIfNoneFor } = vi.hoisted(() => ({
    mockIncrementValueByOneFor: vi.fn(),
    mockSetExpirationIfNoneFor: vi.fn(),
}));

vi.mock("../upstash/upstash-redis", () => ({
    incrementValueByOneFor: mockIncrementValueByOneFor,
    setExpirationIfNoneFor: mockSetExpirationIfNoneFor,
}));

import { isWithinPageViewLimit } from "./page-view-limit";

describe("isWithinPageViewLimit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, "log").mockImplementation(() => {});
    });

    it("counts under its own key prefix, apart from the contact form's", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(2);

        await isWithinPageViewLimit("203.0.113.7");

        expect(mockIncrementValueByOneFor).toHaveBeenCalledWith("page_view_limit:203.0.113.7");
    });

    it("opens a 10 minute window with the first view", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(1);

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);

        expect(mockSetExpirationIfNoneFor).toHaveBeenCalledWith("page_view_limit:203.0.113.7", 600);
    });

    it("asks for the window on every view, so a key that never got one gets it on the next view", async () => {
        mockIncrementValueByOneFor.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
        mockSetExpirationIfNoneFor.mockRejectedValueOnce(new Error("redis down")).mockResolvedValueOnce(undefined);

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);
        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);

        expect(mockSetExpirationIfNoneFor).toHaveBeenCalledTimes(2);
        expect(mockSetExpirationIfNoneFor).toHaveBeenLastCalledWith("page_view_limit:203.0.113.7", 600);
    });

    it("allows the thirtieth view in the window", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(30);

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);
    });

    it("refuses the thirty-first view in the window", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(31);

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(false);
    });

    it("stays pending until the expiry is written", async () => {
        let resolveExpiry!: () => void;
        mockIncrementValueByOneFor.mockResolvedValue(1);
        mockSetExpirationIfNoneFor.mockReturnValue(
            new Promise<void>((resolve) => {
                resolveExpiry = resolve;
            }),
        );
        let settled = false;

        const result = isWithinPageViewLimit("203.0.113.7").then((within) => {
            settled = true;
            return within;
        });
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(mockSetExpirationIfNoneFor).toHaveBeenCalledOnce();
        expect(settled).toBe(false);

        resolveExpiry();

        await expect(result).resolves.toBe(true);
    });

    it("fails open when Redis fails to count", async () => {
        mockIncrementValueByOneFor.mockRejectedValue(new Error("redis down"));

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);
    });

    it("fails open when Redis fails to set the expiry", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(1);
        mockSetExpirationIfNoneFor.mockRejectedValue(new Error("redis down"));

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);
    });
});
