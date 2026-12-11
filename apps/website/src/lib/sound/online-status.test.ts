import { describe, it, expect, vi, afterEach } from "vitest";
import { getOnlineStatus, getServerOnlineStatus, subscribeToOnlineStatus } from "./online-status";

const setOnLine = (value: boolean) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
};

describe("online status", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("getOnlineStatus", () => {
        it("follows navigator.onLine", () => {
            setOnLine(true);
            expect(getOnlineStatus()).toBe(true);

            setOnLine(false);
            expect(getOnlineStatus()).toBe(false);
        });
    });

    describe("getServerOnlineStatus", () => {
        it("reads as offline, so the server renders nothing about sound", () => {
            expect(getServerOnlineStatus()).toBe(false);
        });
    });

    describe("subscribeToOnlineStatus", () => {
        it("calls back on the online and offline events", () => {
            const callback = vi.fn();
            const unsubscribe = subscribeToOnlineStatus(callback);

            window.dispatchEvent(new Event("offline"));
            window.dispatchEvent(new Event("online"));

            expect(callback).toHaveBeenCalledTimes(2);
            unsubscribe();
        });

        it("stops calling back once unsubscribed", () => {
            const callback = vi.fn();
            subscribeToOnlineStatus(callback)();

            window.dispatchEvent(new Event("offline"));
            window.dispatchEvent(new Event("online"));

            expect(callback).not.toHaveBeenCalled();
        });
    });
});
