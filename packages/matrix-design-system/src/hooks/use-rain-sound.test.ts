import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { resetAudioEngine } from "../sound/audio-engine";
import { isRainFalling, readFallingRain } from "../state/rain-sound/rain-sound-falling";
import { writeRainSound } from "../state/rain-sound/rain-sound";
import { useRainSound } from "./use-rain-sound";

const options = { falling: true, stepRate: 10, density: 0.95, fontSize: 20, element: null };

describe("useRainSound", () => {
    beforeEach(() => {
        localStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("reporting the rain", () => {
        it("reports falling rain with its speed and Density", () => {
            renderHook(() => useRainSound({ ...options, stepRate: 14, density: 0.9 }));

            expect(isRainFalling()).toBe(true);
            expect(readFallingRain()).toMatchObject({ stepRate: 14, density: 0.9 });
        });

        it("reports nothing while the rain is not falling", () => {
            renderHook(() => useRainSound({ ...options, falling: false }));

            expect(isRainFalling()).toBe(false);
        });

        it("starts and stops reporting as the rain starts and stops", () => {
            const { rerender } = renderHook((props) => useRainSound(props), { initialProps: options });
            expect(isRainFalling()).toBe(true);

            rerender({ ...options, falling: false });
            expect(isRainFalling()).toBe(false);

            rerender(options);
            expect(isRainFalling()).toBe(true);
        });

        it("stops reporting on unmount", () => {
            const { unmount } = renderHook(() => useRainSound(options));

            unmount();

            expect(isRainFalling()).toBe(false);
        });

        it("reports new settings as they change", () => {
            const { rerender } = renderHook((props) => useRainSound(props), { initialProps: options });

            rerender({ ...options, stepRate: 28, density: 0.82 });

            expect(readFallingRain()).toMatchObject({ stepRate: 28, density: 0.82 });
        });
    });

    describe("Columns", () => {
        it("counts the Columns across the element the rain fills", () => {
            const element = document.createElement("div");
            Object.defineProperty(element, "clientWidth", { configurable: true, get: () => 800 });
            renderHook(() => useRainSound({ ...options, element, fontSize: 20 }));

            expect(readFallingRain()?.columns).toBe(40);
        });

        it("counts them across the viewport until the element is known", () => {
            vi.stubGlobal("innerWidth", 1000);
            renderHook(() => useRainSound({ ...options, fontSize: 20 }));

            expect(readFallingRain()?.columns).toBe(50);
        });

        it("reads the width when asked, so a resize needs no new report", () => {
            let width = 400;
            const element = document.createElement("div");
            Object.defineProperty(element, "clientWidth", { configurable: true, get: () => width });
            renderHook(() => useRainSound({ ...options, element, fontSize: 20 }));
            expect(readFallingRain()?.columns).toBe(20);

            width = 1200;

            expect(readFallingRain()?.columns).toBe(60);
        });

        it("narrows to fewer Columns for a bigger Glyph size", () => {
            const element = document.createElement("div");
            Object.defineProperty(element, "clientWidth", { configurable: true, get: () => 800 });
            const { rerender } = renderHook((props) => useRainSound(props), {
                initialProps: { ...options, element, fontSize: 20 },
            });

            rerender({ ...options, element, fontSize: 40 });

            expect(readFallingRain()?.columns).toBe(20);
        });
    });

    describe("holding the player", () => {
        it("holds the Rain Sound player for as long as it is mounted", () => {
            writeRainSound(true);
            const { unmount } = renderHook(() => useRainSound(options));
            vi.advanceTimersByTime(400);
            expect(FakeAudioContext.instances).toHaveLength(1);

            unmount();
            const created = FakeAudioContext.instances[0].oscillators.length;
            FakeAudioContext.instances[0].currentTime += 5;
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances[0].oscillators).toHaveLength(created);
        });

        it("plays nothing, and opens no audio context, while the switch is off", () => {
            renderHook(() => useRainSound(options));
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });
    });
});
