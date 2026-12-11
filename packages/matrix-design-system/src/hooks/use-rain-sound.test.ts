import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { resetAudioEngine } from "../sound/audio-engine";
import { stubUserActivation } from "../test-utils/user-activation";
import { isRainFalling, readFallingRain, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { writeSound } from "../state/sound/sound";
import { useRainSound } from "./use-rain-sound";

const options: Parameters<typeof useRainSound>[0] = {
    falling: true,
    stepRate: 10,
    density: 0.95,
    fontSize: 20,
    element: null,
};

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

    describe("changing the settings of rain that keeps falling", () => {
        it("neither releases nor registers the rain again, so nothing flaps for the sound", () => {
            const onChange = vi.fn();
            const unsubscribe = subscribeRainFalling(onChange);
            const { rerender } = renderHook((props) => useRainSound(props), { initialProps: options });
            onChange.mockClear();

            rerender({ ...options, stepRate: 28 });
            rerender({ ...options, stepRate: 28, density: 0.8 });
            rerender({ ...options, stepRate: 28, density: 0.8, fontSize: 32 });
            unsubscribe();

            expect(onChange).not.toHaveBeenCalled();
            expect(isRainFalling()).toBe(true);
        });

        it("keeps the Rain Sound playing through a settings change, with the new speed", () => {
            const { rerender } = renderHook((props) => useRainSound(props), { initialProps: options });
            vi.advanceTimersByTime(400);
            const context = FakeAudioContext.instances[0];
            const gainsBefore = context.gains.length;

            rerender({ ...options, stepRate: 28, density: 0.5 });

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context.gains.length).toBe(gainsBefore);
            expect(readFallingRain()).toMatchObject({ stepRate: 28, density: 0.5 });
        });

        it("reads a new element and Glyph size live too", () => {
            const wide = document.createElement("div");
            Object.defineProperty(wide, "clientWidth", { configurable: true, get: () => 800 });
            const { rerender } = renderHook((props) => useRainSound(props), { initialProps: options });

            rerender({ ...options, element: wide, fontSize: 40 });

            expect(readFallingRain()?.columns).toBe(20);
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
            const { unmount } = renderHook(() => useRainSound(options));
            vi.advanceTimersByTime(400);
            expect(FakeAudioContext.instances).toHaveLength(1);

            unmount();
            const created = FakeAudioContext.instances[0].oscillators.length;
            FakeAudioContext.instances[0].currentTime += 5;
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances[0].oscillators).toHaveLength(created);
        });

        it("opens no audio context and builds no chain before the visitor's first gesture, then plays after it", () => {
            const userActivation = stubUserActivation(false);

            try {
                renderHook(() => useRainSound(options));
                vi.advanceTimersByTime(2000);
                expect(FakeAudioContext.instances).toHaveLength(0);

                userActivation.activate();
                window.dispatchEvent(new Event("click"));
                vi.advanceTimersByTime(400);

                expect(FakeAudioContext.instances).toHaveLength(1);
                expect(FakeAudioContext.instances[0].filters).toHaveLength(3);
                expect(FakeAudioContext.instances[0].oscillators.length).toBeGreaterThan(0);
            } finally {
                userActivation.restore();
            }
        });

        it("plays nothing, and opens no audio context, while the Sound Preference is off", () => {
            writeSound("off");
            renderHook(() => useRainSound(options));
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });
    });
});
