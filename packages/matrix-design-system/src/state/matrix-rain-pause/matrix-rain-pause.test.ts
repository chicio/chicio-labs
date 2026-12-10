import { describe, it, expect, vi } from "vitest";
import { isMatrixRainPaused, requestMatrixRainPause, subscribeMatrixRainPause } from "./matrix-rain-pause";

describe("matrix-rain-pause", () => {
    it("is not paused until something asks", () => {
        expect(isMatrixRainPaused()).toBe(false);
    });

    it("is paused while a request is unreleased, and no longer once it is released", () => {
        const release = requestMatrixRainPause();

        expect(isMatrixRainPaused()).toBe(true);

        release();

        expect(isMatrixRainPaused()).toBe(false);
    });

    it("stays paused until every request is released, whatever the order", () => {
        const first = requestMatrixRainPause();
        const second = requestMatrixRainPause();

        first();
        expect(isMatrixRainPaused()).toBe(true);

        second();
        expect(isMatrixRainPaused()).toBe(false);
    });

    it("never takes another request's pause away when a release is called twice", () => {
        const first = requestMatrixRainPause();
        const second = requestMatrixRainPause();

        first();
        first();
        first();

        expect(isMatrixRainPaused()).toBe(true);

        second();

        expect(isMatrixRainPaused()).toBe(false);
    });

    it("is paused exactly while there is at least one unreleased request, over any sequence", () => {
        const releases: Array<() => void> = [];
        let unreleased = 0;
        const sequence = [1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1];

        for (const request of sequence) {
            if (request === 1) {
                releases.push(requestMatrixRainPause());
                unreleased += 1;
            } else if (unreleased > 0) {
                releases.shift()?.();
                unreleased -= 1;
            }

            expect(isMatrixRainPaused()).toBe(unreleased > 0);
        }

        releases.forEach((release) => release());

        expect(isMatrixRainPaused()).toBe(false);
    });

    describe("subscribeMatrixRainPause", () => {
        it("tells a subscriber when a request is made and when it is released", () => {
            const listener = vi.fn();
            const unsubscribe = subscribeMatrixRainPause(listener);

            const release = requestMatrixRainPause();
            expect(listener).toHaveBeenCalledTimes(1);

            release();
            expect(listener).toHaveBeenCalledTimes(2);

            unsubscribe();
        });

        it("does not tell a subscriber about a second release of the same request", () => {
            const release = requestMatrixRainPause();
            const listener = vi.fn();
            const unsubscribe = subscribeMatrixRainPause(listener);

            release();
            release();

            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
        });

        it("stops telling a subscriber once it has unsubscribed", () => {
            const listener = vi.fn();
            subscribeMatrixRainPause(listener)();

            requestMatrixRainPause()();

            expect(listener).not.toHaveBeenCalled();
        });
    });
});
