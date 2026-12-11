import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSoundtrack } from "./use-soundtrack";
import { writeSound } from "../state/sound/sound";

class FakeAudio {
    static instances: FakeAudio[] = [];
    static playResult: () => Promise<void> = () => Promise.resolve();

    loop = false;
    volume = 1;
    listeners = new Map<string, () => void>();
    play = vi.fn(() => FakeAudio.playResult());
    pause = vi.fn();
    load = vi.fn();
    removeAttribute = vi.fn();

    constructor(public src: string) {
        FakeAudio.instances.push(this);
    }

    addEventListener(type: string, listener: () => void) {
        this.listeners.set(type, listener);
    }

    removeEventListener(type: string) {
        this.listeners.delete(type);
    }
}

const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
};

const flush = async () => {
    await act(async () => {
        await Promise.resolve();
    });
};

describe("useSoundtrack", () => {
    beforeEach(() => {
        localStorage.clear();
        FakeAudio.instances = [];
        FakeAudio.playResult = () => Promise.resolve();
        vi.stubGlobal("Audio", FakeAudio);
        vi.useFakeTimers();
        Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("what plays", () => {
        it.each(["off", "effects"] as const)("never plays at %s", async (level) => {
            writeSound(level);
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            expect(FakeAudio.instances).toHaveLength(0);
        });

        it("plays when nothing has been chosen, because the default is effects and music", async () => {
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
        });

        it("does not play at effects-and-music when the caller says it is inactive", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", false));
            await flush();

            expect(FakeAudio.instances).toHaveLength(0);
        });

        it("plays the track in a loop at effects-and-music when active", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            const [audio] = FakeAudio.instances;
            expect(FakeAudio.instances).toHaveLength(1);
            expect(audio.src).toBe("/track.mp3");
            expect(audio.loop).toBe(true);
            expect(audio.play).toHaveBeenCalledOnce();
        });

        it("starts when the level rises to effects-and-music", async () => {
            writeSound("effects");
            renderHook(() => useSoundtrack("/track.mp3", true));
            expect(FakeAudio.instances).toHaveLength(0);

            act(() => {
                writeSound("effects-and-music");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
        });
    });

    describe("fade-in", () => {
        it("starts silent and reaches the target volume after the fade", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.4, fadeInMs: 1000 }));
            const [audio] = FakeAudio.instances;
            expect(audio.volume).toBe(0);
            await flush();

            act(() => {
                vi.advanceTimersByTime(500);
            });
            expect(audio.volume).toBeGreaterThan(0);
            expect(audio.volume).toBeLessThan(0.4);

            act(() => {
                vi.advanceTimersByTime(600);
            });
            expect(audio.volume).toBeCloseTo(0.4);
        });

        it("never exceeds the target volume", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.3, fadeInMs: 200 }));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                vi.advanceTimersByTime(10_000);
            });

            expect(audio.volume).toBeCloseTo(0.3);
        });

        it("defaults to a half volume reached after a gentle fade", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                vi.advanceTimersByTime(1000);
            });
            expect(audio.volume).toBeLessThan(0.5);

            act(() => {
                vi.advanceTimersByTime(1000);
            });
            expect(audio.volume).toBeCloseTo(0.5);
        });
    });

    describe("fade timer", () => {
        it("releases its timer once the fade has finished", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.5, fadeInMs: 500 }));
            await flush();
            expect(vi.getTimerCount()).toBe(1);

            act(() => {
                vi.advanceTimersByTime(600);
            });

            expect(vi.getTimerCount()).toBe(0);
        });

        it("runs a single fade when played again while still fading", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.5, fadeInMs: 1000 }));
            const [audio] = FakeAudio.instances;
            await flush();
            act(() => {
                vi.advanceTimersByTime(100);
            });

            act(() => {
                setHidden(false);
            });
            await flush();

            expect(vi.getTimerCount()).toBe(1);
            const before = audio.volume;
            act(() => {
                vi.advanceTimersByTime(50);
            });
            expect(audio.volume - before).toBeCloseTo(0.025);
        });
    });

    describe("while the tab is hidden", () => {
        it("pauses when the tab is hidden and plays again when it is visible", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                setHidden(true);
            });
            expect(audio.pause).toHaveBeenCalled();

            act(() => {
                setHidden(false);
            });
            await flush();
            expect(audio.play).toHaveBeenCalledTimes(2);
        });

        it("stops the fade while hidden", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.5, fadeInMs: 1000 }));
            const [audio] = FakeAudio.instances;
            await flush();
            act(() => {
                vi.advanceTimersByTime(200);
            });
            const volumeBeforeHide = audio.volume;

            act(() => {
                setHidden(true);
                vi.advanceTimersByTime(2000);
            });

            expect(audio.volume).toBe(volumeBeforeHide);
        });

        it("does not start while the tab is hidden, only once it becomes visible", async () => {
            writeSound("effects-and-music");
            Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();
            expect(audio.play).not.toHaveBeenCalled();

            act(() => {
                setHidden(false);
            });
            await flush();

            expect(audio.play).toHaveBeenCalledOnce();
        });
    });

    describe("stopping", () => {
        it("stops and releases the track on unmount", async () => {
            writeSound("effects-and-music");
            const { unmount } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            unmount();

            expect(audio.pause).toHaveBeenCalled();
            expect(audio.removeAttribute).toHaveBeenCalledWith("src");
            expect(audio.load).toHaveBeenCalled();
            expect(audio.listeners.size).toBe(0);
        });

        it("stops listening to visibility changes on unmount", async () => {
            writeSound("effects-and-music");
            const { unmount } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();
            unmount();
            audio.play.mockClear();

            act(() => {
                setHidden(true);
                setHidden(false);
            });

            expect(audio.play).not.toHaveBeenCalled();
        });

        it("stops the fade on unmount", async () => {
            writeSound("effects-and-music");
            const { unmount } = renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.5, fadeInMs: 1000 }));
            const [audio] = FakeAudio.instances;
            await flush();
            unmount();
            const volume = audio.volume;

            act(() => {
                vi.advanceTimersByTime(2000);
            });

            expect(audio.volume).toBe(volume);
        });

        it("stops and releases the track when the level drops below effects-and-music", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                writeSound("effects");
            });

            expect(audio.pause).toHaveBeenCalled();
            expect(audio.removeAttribute).toHaveBeenCalledWith("src");
        });

        it("stops the track when the caller says it is no longer active", async () => {
            writeSound("effects-and-music");
            const { rerender } = renderHook(({ active }) => useSoundtrack("/track.mp3", active), {
                initialProps: { active: true },
            });
            const [audio] = FakeAudio.instances;
            await flush();

            rerender({ active: false });

            expect(audio.pause).toHaveBeenCalled();
        });
    });

    describe("failures stay silent", () => {
        it("does not throw when play is rejected", async () => {
            FakeAudio.playResult = () => Promise.reject(new Error("blocked"));
            writeSound("effects-and-music");

            expect(() => renderHook(() => useSoundtrack("/track.mp3", true))).not.toThrow();
            await flush();
            const [audio] = FakeAudio.instances;

            expect(audio.pause).toHaveBeenCalled();
            act(() => {
                vi.advanceTimersByTime(5000);
            });
            expect(audio.volume).toBe(0);
        });

        it("silences the track on a load error", async () => {
            writeSound("effects-and-music");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                audio.listeners.get("error")?.();
            });

            expect(audio.pause).toHaveBeenCalled();
        });
    });

    describe("the explicit control", () => {
        const notAllowed = () => {
            const error = new Error("blocked");
            error.name = "NotAllowedError";

            return Promise.reject(error);
        };

        it("reports playing once the track has started, and not before", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            expect(result.current.playing).toBe(false);
            expect(result.current.blocked).toBe(false);

            await flush();

            expect(result.current.playing).toBe(true);
            expect(result.current.blocked).toBe(false);
        });

        it("reports blocked, and not playing, when the browser refuses to autoplay", async () => {
            FakeAudio.playResult = notAllowed;
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));

            await flush();

            expect(result.current.blocked).toBe(true);
            expect(result.current.playing).toBe(false);
        });

        it("does not call a failure that is not a refusal blocked", async () => {
            FakeAudio.playResult = () => Promise.reject(new Error("no such file"));
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));

            await flush();

            expect(result.current.blocked).toBe(false);
            expect(result.current.playing).toBe(false);
        });

        it("plays on a click after the browser blocked autoplay", async () => {
            FakeAudio.playResult = notAllowed;
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();
            FakeAudio.playResult = () => Promise.resolve();

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances.at(-1)?.play).toHaveBeenCalled();
            expect(result.current.playing).toBe(true);
            expect(result.current.blocked).toBe(false);
        });

        it("plays again on every click while the browser keeps refusing", async () => {
            FakeAudio.playResult = notAllowed;
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();
            const afterAutoplay = FakeAudio.instances.length;

            act(() => {
                result.current.toggle();
            });
            await flush();
            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(afterAutoplay + 2);
            expect(result.current.blocked).toBe(true);
        });

        it.each(["off", "effects"] as const)(
            "plays on a click at %s without changing the Sound Preference",
            async (level) => {
                writeSound(level);
                const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
                await flush();
                expect(FakeAudio.instances).toHaveLength(0);

                act(() => {
                    result.current.toggle();
                });
                await flush();

                expect(FakeAudio.instances).toHaveLength(1);
                expect(result.current.playing).toBe(true);
                expect(localStorage.getItem("fabrizioduroni_sound")).toBe(level);
            },
        );

        it("pauses a playing track on a click and keeps it paused", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                result.current.toggle();
            });

            expect(audio.pause).toHaveBeenCalled();
            expect(result.current.playing).toBe(false);
            expect(FakeAudio.instances).toHaveLength(1);
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe("effects-and-music");
        });

        it("plays again on the next click after a pause", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            act(() => {
                result.current.toggle();
            });
            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(result.current.playing).toBe(true);
        });

        it("does not let a later change of level override the visitor's pause", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();
            act(() => {
                result.current.toggle();
            });

            act(() => {
                writeSound("effects");
            });
            act(() => {
                writeSound("effects-and-music");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(result.current.playing).toBe(false);
        });

        it("plays nothing on a click while the caller says it is inactive", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", false));

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(0);
            expect(result.current.playing).toBe(false);
        });

        it("stops reporting playing while the tab is hidden", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            act(() => {
                setHidden(true);
            });

            expect(result.current.playing).toBe(false);
        });

        it("stops reporting playing on a load error", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                audio.listeners.get("error")?.();
            });

            expect(result.current.playing).toBe(false);
        });
    });

    describe("choosing off", () => {
        it("stops a track a click started, and clears the click's play", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            await flush();
            const [audio] = FakeAudio.instances;
            expect(result.current.playing).toBe(true);

            act(() => {
                writeSound("off");
            });

            expect(audio.pause).toHaveBeenCalled();
            expect(result.current.playing).toBe(false);

            act(() => {
                writeSound("effects");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(result.current.playing).toBe(false);
        });

        it("still plays on a click at off afterwards", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            await flush();
            act(() => {
                writeSound("off");
            });

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(result.current.playing).toBe(true);
        });

        it("keeps a click's play while the level moves between the two others", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            await flush();

            act(() => {
                writeSound("effects-and-music");
            });
            act(() => {
                writeSound("effects");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(result.current.playing).toBe(true);
        });
    });

    describe("a pause the visitor made", () => {
        it("survives going through off and back to effects and music", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();
            act(() => {
                result.current.toggle();
            });

            act(() => {
                writeSound("off");
            });
            act(() => {
                writeSound("effects-and-music");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(result.current.playing).toBe(false);
        });
    });

    describe("a click after the track stopped on its own", () => {
        it("plays again once a load error has stopped it", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();
            act(() => {
                audio.listeners.get("error")?.();
            });
            expect(result.current.playing).toBe(false);

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(result.current.playing).toBe(true);
        });
    });

    describe("a second click while play is still pending", () => {
        let settle: () => void = () => {};

        beforeEach(() => {
            FakeAudio.playResult = () =>
                new Promise<void>((resolve) => {
                    settle = resolve;
                });
        });

        it("pauses instead of starting the track again", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            const [audio] = FakeAudio.instances;
            expect(result.current.playing).toBe(false);

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(audio.pause).toHaveBeenCalled();
            expect(result.current.playing).toBe(false);
        });

        it("stays paused when the pending play settles afterwards", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            act(() => {
                result.current.toggle();
            });

            settle();
            await flush();

            expect(result.current.playing).toBe(false);
        });

        it("pauses an autoplay that is still pending too", async () => {
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));

            act(() => {
                result.current.toggle();
            });
            settle();
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(result.current.playing).toBe(false);
        });

        it("ignores a refusal that arrives after the pause", async () => {
            let refuse: (error: Error) => void = () => {};
            FakeAudio.playResult = () =>
                new Promise<void>((_, reject) => {
                    refuse = reject;
                });
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            act(() => {
                result.current.toggle();
            });

            refuse(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
            await flush();

            expect(result.current.blocked).toBe(false);
        });

        it("plays again on the click after, once the pause has been made", async () => {
            writeSound("effects");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            act(() => {
                result.current.toggle();
            });
            act(() => {
                result.current.toggle();
            });
            await flush();

            act(() => {
                result.current.toggle();
            });

            expect(FakeAudio.instances).toHaveLength(2);
        });

        it("starts a click again once a refused play has settled", async () => {
            FakeAudio.playResult = () =>
                Promise.reject(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
            writeSound("effects-and-music");
            const { result } = renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();
            expect(result.current.blocked).toBe(true);

            act(() => {
                result.current.toggle();
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(result.current.blocked).toBe(true);
        });
    });
});
