import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockIncrementValueByOneFor, mockSetExpirationFor } = vi.hoisted(() => ({
    mockIncrementValueByOneFor: vi.fn(),
    mockSetExpirationFor: vi.fn(),
}));

vi.mock("../upstash/upstash-redis", () => ({
    incrementValueByOneFor: mockIncrementValueByOneFor,
    setExpirationFor: mockSetExpirationFor,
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

        expect(mockSetExpirationFor).toHaveBeenCalledWith("page_view_limit:203.0.113.7", 600);
    });

    it("does not extend the window with later views", async () => {
        mockIncrementValueByOneFor.mockResolvedValue(2);

        await isWithinPageViewLimit("203.0.113.7");

        expect(mockSetExpirationFor).not.toHaveBeenCalled();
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
        mockSetExpirationFor.mockReturnValue(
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

        expect(mockSetExpirationFor).toHaveBeenCalledOnce();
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
        mockSetExpirationFor.mockRejectedValue(new Error("redis down"));

        await expect(isWithinPageViewLimit("203.0.113.7")).resolves.toBe(true);
    });
});
