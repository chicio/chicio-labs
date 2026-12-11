import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { acquireRainSoundPlayer } from "../sound/rain-sound-player";
import { resetAudioEngine } from "../sound/audio-engine";
import { writeRainSound } from "../state/rain-sound/rain-sound";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";
import {
    isRainSoundPausedByRequest,
    isRainSoundRequested,
    isRainSoundRequestedAtAnyLevel,
} from "../state/rain-sound/rain-sound-request";
import { requestRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { readSound, writeSound } from "../state/sound/sound";
import type { SoundLevel } from "../state/sound/sound";
import { useRainSoundRequest } from "./use-rain-sound-request";

const rain = { stepRate: 20, density: 0, columns: 60 };

const context = () => FakeAudioContext.instances[0];

const advance = (seconds: number) => {
    act(() => {
        for (let elapsed = 0; elapsed < seconds; elapsed += 0.2) {
            if (context() !== undefined) {
                context().currentTime += 0.2;
            }

            vi.advanceTimersByTime(200);
        }
    });
};

describe("useRainSoundRequest", () => {
    const cleanups: Array<() => void> = [];

    const hold = () => {
        cleanups.push(acquireRainSoundPlayer());
    };

    const fall = () => {
        const release = reportRainFalling(() => rain);
        cleanups.push(release);

        return release;
    };

    const bodies = () => context().oscillators.filter((oscillator) => oscillator.type === "triangle");

    beforeEach(() => {
        localStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("holding the request", () => {
        it("asks for the Rain Sound while mounted, and lets go when it unmounts", () => {
            const { unmount } = renderHook(() => useRainSoundRequest());
            expect(isRainSoundRequested()).toBe(true);
            expect(isRainSoundRequestedAtAnyLevel()).toBe(false);

            unmount();

            expect(isRainSoundRequested()).toBe(false);
        });

        it("lets go of a paused request too when it unmounts, so the Pause never outlives the page", () => {
            hold();
            fall();
            const { result, unmount } = renderHook(() => useRainSoundRequest());
            advance(1);
            act(() => result.current.toggle());
            expect(isRainSoundPausedByRequest()).toBe(true);

            unmount();

            expect(isRainSoundPausedByRequest()).toBe(false);
        });

        it("stops the Rain Sound when it unmounts, unless the switch is on", () => {
            hold();
            fall();
            const { unmount } = renderHook(() => useRainSoundRequest());
            advance(1);
            expect(bodies().length).toBeGreaterThan(0);

            unmount();
            const before = bodies().length;
            advance(3);

            expect(bodies()).toHaveLength(before);
        });

        it("keeps playing after it unmounts when the switch is on", () => {
            writeRainSound(true);
            hold();
            fall();
            const { unmount } = renderHook(() => useRainSoundRequest());
            advance(1);

            unmount();
            const before = bodies().length;
            advance(2);

            expect(bodies().length).toBeGreaterThan(before);
        });
    });

    describe("at effects and music", () => {
        it("plays on its own, over falling rain, with the context running", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            expect(result.current).toMatchObject({ playing: true, blocked: false, falling: true, pressed: false });
        });

        it("is not falling, so not playing, with no rain", () => {
            hold();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            expect(result.current).toMatchObject({ playing: false, falling: false });
        });

        it("is blocked until the browser lets audio start, then plays", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            expect(result.current).toMatchObject({ playing: false, blocked: true, falling: true });
            expect(bodies()).toHaveLength(0);

            act(() => context().changeState("running"));
            advance(1);

            expect(result.current).toMatchObject({ playing: true, blocked: false });
            expect(bodies().length).toBeGreaterThan(0);
        });

        it("is not playing while silence is asked for, and plays again after", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            let release = () => {};
            act(() => {
                release = requestRainSoundSilence();
            });
            expect(result.current.playing).toBe(false);

            act(() => release());
            advance(1);
            expect(result.current.playing).toBe(true);
        });

        it("pauses on toggle, never writing the switch or the Sound Preference", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            act(() => result.current.toggle());
            advance(1);

            expect(result.current).toMatchObject({ playing: false, pressed: true });
            expect(isRainSoundPausedByRequest()).toBe(true);
            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBeNull();
            expect(localStorage.getItem("fabrizioduroni_sound")).toBeNull();
        });

        it("plays again on the next toggle", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);
            act(() => result.current.toggle());

            act(() => result.current.toggle());
            advance(1);

            expect(result.current.playing).toBe(true);
            expect(isRainSoundRequestedAtAnyLevel()).toBe(true);
        });

        it("goes quiet on Pause even with the switch on", () => {
            writeRainSound(true);
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);
            expect(result.current.playing).toBe(true);

            act(() => result.current.toggle());
            const before = bodies().length;
            advance(3);

            expect(result.current.playing).toBe(false);
            expect(bodies()).toHaveLength(before);
        });
    });

    describe.each<SoundLevel>(["off", "effects"])("at the lower level %s", (level) => {
        beforeEach(() => {
            writeSound(level);
        });

        it("does not start on its own", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(2);

            expect(result.current).toMatchObject({ playing: false, pressed: false });
            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("plays when the visitor presses Play, without writing the Sound Preference", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);

            act(() => result.current.toggle());
            advance(2);

            expect(result.current).toMatchObject({ playing: true, pressed: true });
            expect(bodies().length).toBeGreaterThan(0);
            expect(readSound()).toBe(level);
            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBeNull();
        });
    });

    describe("choosing off", () => {
        it("ends an explicit Play, and the next click plays again", () => {
            writeSound("effects");
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            act(() => result.current.toggle());
            advance(2);
            expect(result.current.playing).toBe(true);

            act(() => writeSound("off"));
            const before = bodies().length;
            advance(3);

            expect(result.current).toMatchObject({ playing: false, pressed: false });
            expect(bodies()).toHaveLength(before);

            act(() => result.current.toggle());
            advance(2);
            expect(result.current.playing).toBe(true);
        });

        it("keeps a Pause paused", () => {
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            advance(1);
            act(() => result.current.toggle());

            act(() => writeSound("off"));

            expect(result.current.pressed).toBe(true);
            expect(isRainSoundPausedByRequest()).toBe(true);
        });
    });

    describe("changing the level", () => {
        it("keeps an explicit Play when the level moves to anything but off", () => {
            writeSound("effects");
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            act(() => result.current.toggle());
            expect(result.current.pressed).toBe(true);

            act(() => writeSound("effects-and-music"));

            expect(result.current.pressed).toBe(true);
            expect(isRainSoundRequestedAtAnyLevel()).toBe(true);
        });
    });

    describe("on the server", () => {
        it("says nothing is falling, blocked or playing, and that nothing was pressed", () => {
            const Probe = () => {
                const { playing, blocked, falling, pressed } = useRainSoundRequest();

                return createElement("span", null, JSON.stringify({ playing, blocked, falling, pressed }));
            };

            expect(renderToString(createElement(Probe))).toContain(
                "{&quot;playing&quot;:false,&quot;blocked&quot;:true,&quot;falling&quot;:false,&quot;pressed&quot;:false}",
            );
        });
    });

    describe("an Easter Egg open", () => {
        it("silences an explicit Play too", () => {
            writeSound("effects");
            hold();
            fall();
            const { result } = renderHook(() => useRainSoundRequest());
            act(() => result.current.toggle());
            advance(1);
            expect(result.current.playing).toBe(true);

            let release = () => {};
            act(() => {
                release = requestRainSoundSilence();
            });
            const before = bodies().length;
            advance(3);

            expect(result.current.playing).toBe(false);
            expect(bodies()).toHaveLength(before);

            act(() => release());
            advance(1);
            expect(result.current.playing).toBe(true);
        });
    });
});
