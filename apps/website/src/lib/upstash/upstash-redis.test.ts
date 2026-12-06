import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockExpire } = vi.hoisted(() => ({ mockExpire: vi.fn() }));

vi.mock("@upstash/redis", () => ({
    Redis: class {
        expire = mockExpire;
    },
}));

import { setExpirationIfNoneFor } from "./upstash-redis";

describe("upstash-redis", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("setExpirationIfNoneFor", () => {
        it("sets the expiry with NX, so a key that already has one keeps it", async () => {
            await setExpirationIfNoneFor("key", 600);

            expect(mockExpire).toHaveBeenCalledWith("key", 600, "NX");
        });
    });
});
