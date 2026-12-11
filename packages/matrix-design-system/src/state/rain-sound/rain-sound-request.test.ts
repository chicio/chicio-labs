import { describe, it, expect, vi } from "vitest";
import {
    isRainSoundPausedByRequest,
    isRainSoundRequested,
    isRainSoundRequestedAtAnyLevel,
    requestRainSound,
    subscribeRainSoundRequest,
} from "./rain-sound-request";

describe("rain sound request", () => {
    it("asks for nothing until something requests it", () => {
        expect(isRainSoundRequested()).toBe(false);
        expect(isRainSoundRequestedAtAnyLevel()).toBe(false);
        expect(isRainSoundPausedByRequest()).toBe(false);
    });

    it("is requested, but only for effects and music, while a request is unreleased", () => {
        const request = requestRainSound();

        expect(isRainSoundRequested()).toBe(true);
        expect(isRainSoundRequestedAtAnyLevel()).toBe(false);
        expect(isRainSoundPausedByRequest()).toBe(false);

        request.release();
        expect(isRainSoundRequested()).toBe(false);
    });

    it("follows the mode of the request", () => {
        const request = requestRainSound();

        request.setMode("any-level");
        expect(isRainSoundRequested()).toBe(true);
        expect(isRainSoundRequestedAtAnyLevel()).toBe(true);
        expect(isRainSoundPausedByRequest()).toBe(false);

        request.setMode("paused");
        expect(isRainSoundRequested()).toBe(false);
        expect(isRainSoundRequestedAtAnyLevel()).toBe(false);
        expect(isRainSoundPausedByRequest()).toBe(true);

        request.setMode("auto");
        expect(isRainSoundRequested()).toBe(true);
        expect(isRainSoundPausedByRequest()).toBe(false);

        request.release();
    });

    it("stays requested until every request is released, whatever the order", () => {
        const first = requestRainSound();
        const second = requestRainSound();

        first.release();
        expect(isRainSoundRequested()).toBe(true);

        second.release();
        expect(isRainSoundRequested()).toBe(false);
    });

    it("never takes another request away when a release is called twice", () => {
        const first = requestRainSound();
        const second = requestRainSound();

        first.release();
        first.release();
        expect(isRainSoundRequested()).toBe(true);

        second.release();
        expect(isRainSoundRequested()).toBe(false);
    });

    it("ignores a mode set after the release", () => {
        const request = requestRainSound();
        request.release();

        request.setMode("any-level");

        expect(isRainSoundRequested()).toBe(false);
        expect(isRainSoundRequestedAtAnyLevel()).toBe(false);
    });

    describe("subscribeRainSoundRequest", () => {
        it("tells a subscriber when a request is made, changes mode and is released", () => {
            const listener = vi.fn();
            const unsubscribe = subscribeRainSoundRequest(listener);

            const request = requestRainSound();
            expect(listener).toHaveBeenCalledTimes(1);

            request.setMode("any-level");
            expect(listener).toHaveBeenCalledTimes(2);

            request.release();
            expect(listener).toHaveBeenCalledTimes(3);

            unsubscribe();
        });

        it("does not tell a subscriber about a mode that did not change, or a second release", () => {
            const request = requestRainSound();
            const listener = vi.fn();
            const unsubscribe = subscribeRainSoundRequest(listener);

            request.setMode("auto");
            request.release();
            request.release();

            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
        });

        it("stops telling a subscriber once it has unsubscribed", () => {
            const listener = vi.fn();
            subscribeRainSoundRequest(listener)();

            requestRainSound().release();

            expect(listener).not.toHaveBeenCalled();
        });
    });
});
