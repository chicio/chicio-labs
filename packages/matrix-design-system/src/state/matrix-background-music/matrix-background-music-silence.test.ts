import { describe, it, expect, vi } from "vitest";
import {
    isMatrixBackgroundMusicSilenced,
    requestMatrixBackgroundMusicSilence,
    subscribeMatrixBackgroundMusicSilence,
} from "./matrix-background-music-silence";

describe("Matrix Background Music silence", () => {
    it("is not silenced until something asks", () => {
        expect(isMatrixBackgroundMusicSilenced()).toBe(false);
    });

    it("is silenced while a request is unreleased, and no longer once it is released", () => {
        const release = requestMatrixBackgroundMusicSilence();
        expect(isMatrixBackgroundMusicSilenced()).toBe(true);

        release();
        expect(isMatrixBackgroundMusicSilenced()).toBe(false);
    });

    it("stays silenced until every request is released, whatever the order", () => {
        const first = requestMatrixBackgroundMusicSilence();
        const second = requestMatrixBackgroundMusicSilence();

        first();
        expect(isMatrixBackgroundMusicSilenced()).toBe(true);

        second();
        expect(isMatrixBackgroundMusicSilenced()).toBe(false);
    });

    it("never takes another request's silence away when a release is called twice", () => {
        const first = requestMatrixBackgroundMusicSilence();
        const second = requestMatrixBackgroundMusicSilence();

        first();
        first();

        expect(isMatrixBackgroundMusicSilenced()).toBe(true);

        second();
        expect(isMatrixBackgroundMusicSilenced()).toBe(false);
    });

    describe("subscribeMatrixBackgroundMusicSilence", () => {
        it("tells a subscriber when a request is made and when it is released", () => {
            const listener = vi.fn();
            const unsubscribe = subscribeMatrixBackgroundMusicSilence(listener);

            const release = requestMatrixBackgroundMusicSilence();
            expect(listener).toHaveBeenCalledTimes(1);

            release();
            expect(listener).toHaveBeenCalledTimes(2);

            unsubscribe();
        });

        it("does not tell a subscriber about a second release of the same request", () => {
            const release = requestMatrixBackgroundMusicSilence();
            const listener = vi.fn();
            const unsubscribe = subscribeMatrixBackgroundMusicSilence(listener);

            release();
            release();

            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
        });

        it("stops telling a subscriber once it has unsubscribed", () => {
            const listener = vi.fn();
            subscribeMatrixBackgroundMusicSilence(listener)();

            requestMatrixBackgroundMusicSilence()();

            expect(listener).not.toHaveBeenCalled();
        });
    });
});
