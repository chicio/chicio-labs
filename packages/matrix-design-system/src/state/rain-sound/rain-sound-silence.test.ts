import { describe, it, expect, vi } from "vitest";
import { isRainSoundSilenced, requestRainSoundSilence, subscribeRainSoundSilence } from "./rain-sound-silence";

describe("rain sound silence", () => {
    it("is not silenced until something asks", () => {
        expect(isRainSoundSilenced()).toBe(false);
    });

    it("is silenced while a request is unreleased, and no longer once it is released", () => {
        const release = requestRainSoundSilence();
        expect(isRainSoundSilenced()).toBe(true);

        release();
        expect(isRainSoundSilenced()).toBe(false);
    });

    it("stays silenced until every request is released, whatever the order", () => {
        const first = requestRainSoundSilence();
        const second = requestRainSoundSilence();

        first();
        expect(isRainSoundSilenced()).toBe(true);

        second();
        expect(isRainSoundSilenced()).toBe(false);
    });

    it("never takes another request's silence away when a release is called twice", () => {
        const first = requestRainSoundSilence();
        const second = requestRainSoundSilence();

        first();
        first();

        expect(isRainSoundSilenced()).toBe(true);

        second();
        expect(isRainSoundSilenced()).toBe(false);
    });

    describe("subscribeRainSoundSilence", () => {
        it("tells a subscriber when a request is made and when it is released", () => {
            const listener = vi.fn();
            const unsubscribe = subscribeRainSoundSilence(listener);

            const release = requestRainSoundSilence();
            expect(listener).toHaveBeenCalledTimes(1);

            release();
            expect(listener).toHaveBeenCalledTimes(2);

            unsubscribe();
        });

        it("does not tell a subscriber about a second release of the same request", () => {
            const release = requestRainSoundSilence();
            const listener = vi.fn();
            const unsubscribe = subscribeRainSoundSilence(listener);

            release();
            release();

            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
        });

        it("stops telling a subscriber once it has unsubscribed", () => {
            const listener = vi.fn();
            subscribeRainSoundSilence(listener)();

            requestRainSoundSilence()();

            expect(listener).not.toHaveBeenCalled();
        });
    });
});
