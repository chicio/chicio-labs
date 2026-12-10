import { describe, it, expect, vi } from "vitest";
import { isRainFalling, readFallingRain, reportRainFalling, subscribeRainFalling } from "./rain-sound-falling";

const rain = (stepRate: number) => ({ stepRate, density: 0.9, columns: 40 });

describe("rain sound falling", () => {
    it("has no rain until something reports it", () => {
        expect(isRainFalling()).toBe(false);
        expect(readFallingRain()).toBeNull();
    });

    it("has rain while a report is unreleased, and none once released", () => {
        const release = reportRainFalling(() => rain(10));
        expect(isRainFalling()).toBe(true);

        release();
        expect(isRainFalling()).toBe(false);
    });

    it("asks the reporter for the rain every time, so it always reads the current rain", () => {
        let stepRate = 10;
        const release = reportRainFalling(() => rain(stepRate));

        expect(readFallingRain()?.stepRate).toBe(10);

        stepRate = 20;
        expect(readFallingRain()?.stepRate).toBe(20);

        release();
    });

    it("lets the most recent rain give the sound its shape, and falls back when it stops", () => {
        const first = reportRainFalling(() => rain(10));
        const second = reportRainFalling(() => rain(20));
        expect(readFallingRain()?.stepRate).toBe(20);

        second();
        expect(readFallingRain()?.stepRate).toBe(10);
        expect(isRainFalling()).toBe(true);

        first();
        expect(isRainFalling()).toBe(false);
    });

    it("never takes another report away when a release is called twice", () => {
        const first = reportRainFalling(() => rain(10));
        const second = reportRainFalling(() => rain(20));

        first();
        first();

        expect(isRainFalling()).toBe(true);
        expect(readFallingRain()?.stepRate).toBe(20);

        second();
    });

    it("tells a subscriber when rain starts and stops falling, and not after it unsubscribes", () => {
        const listener = vi.fn();
        const unsubscribe = subscribeRainFalling(listener);

        const release = reportRainFalling(() => rain(10));
        release();
        release();
        expect(listener).toHaveBeenCalledTimes(2);

        unsubscribe();
        reportRainFalling(() => rain(10))();
        expect(listener).toHaveBeenCalledTimes(2);
    });
});
