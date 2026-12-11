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
        it("never plays at off", async () => {
            writeSound("off");
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            expect(FakeAudio.instances).toHaveLength(0);
        });

        it("plays when nothing has been chosen, because the default is on", async () => {
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
        });

        it("does not play at on when the caller says it is inactive", async () => {
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", false));
            await flush();

            expect(FakeAudio.instances).toHaveLength(0);
        });

        it("plays the track in a loop at on when active", async () => {
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            const [audio] = FakeAudio.instances;
            expect(FakeAudio.instances).toHaveLength(1);
            expect(audio.src).toBe("/track.mp3");
            expect(audio.loop).toBe(true);
            expect(audio.play).toHaveBeenCalledOnce();
        });

        it("starts when the Sound Preference is turned on", async () => {
            writeSound("off");
            renderHook(() => useSoundtrack("/track.mp3", true));
            expect(FakeAudio.instances).toHaveLength(0);

            act(() => {
                writeSound("on");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
        });

        it("starts the track again when the Sound Preference is turned back on", async () => {
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true));
            await flush();

            act(() => {
                writeSound("off");
            });
            act(() => {
                writeSound("on");
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(2);
        });
    });

    describe("fade-in", () => {
        it("starts silent and reaches the target volume after the fade", async () => {
            writeSound("on");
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
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.3, fadeInMs: 200 }));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                vi.advanceTimersByTime(10_000);
            });

            expect(audio.volume).toBeCloseTo(0.3);
        });

        it("defaults to a half volume reached after a gentle fade", async () => {
            writeSound("on");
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
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true, { volume: 0.5, fadeInMs: 500 }));
            await flush();
            expect(vi.getTimerCount()).toBe(1);

            act(() => {
                vi.advanceTimersByTime(600);
            });

            expect(vi.getTimerCount()).toBe(0);
        });

        it("runs a single fade when played again while still fading", async () => {
            writeSound("on");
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
            writeSound("on");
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
            writeSound("on");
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
            writeSound("on");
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
            writeSound("on");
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
            writeSound("on");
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
            writeSound("on");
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

        it("stops and releases the track when the Sound Preference is turned off", async () => {
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                writeSound("off");
            });

            expect(audio.pause).toHaveBeenCalled();
            expect(audio.removeAttribute).toHaveBeenCalledWith("src");
        });

        it("stops the track when the caller says it is no longer active", async () => {
            writeSound("on");
            const { rerender } = renderHook(({ active }) => useSoundtrack("/track.mp3", active), {
                initialProps: { active: true },
            });
            const [audio] = FakeAudio.instances;
            await flush();

            rerender({ active: false });

            expect(audio.pause).toHaveBeenCalled();
        });
    });

    describe("a play that settles after the track was released", () => {
        let settle: (outcome: "play" | "refuse") => void = () => {};

        beforeEach(() => {
            FakeAudio.playResult = () =>
                new Promise<void>((resolve, reject) => {
                    settle = (outcome) => (outcome === "play" ? resolve() : reject(new Error("blocked")));
                });
        });

        it("does not start a fade once it has been unmounted", async () => {
            writeSound("on");
            const { unmount } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            unmount();

            settle("play");
            await flush();
            act(() => {
                vi.advanceTimersByTime(3000);
            });

            expect(vi.getTimerCount()).toBe(0);
            expect(audio.volume).toBe(0);
        });

        it("does not silence the released track a second time when the play is refused", async () => {
            writeSound("on");
            const { unmount } = renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            unmount();
            const pauses = audio.pause.mock.calls.length;

            settle("refuse");
            await flush();

            expect(audio.pause).toHaveBeenCalledTimes(pauses);
        });
    });

    describe("failures stay silent", () => {
        it("does not throw when play is rejected", async () => {
            FakeAudio.playResult = () => Promise.reject(new Error("blocked"));
            writeSound("on");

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
            writeSound("on");
            renderHook(() => useSoundtrack("/track.mp3", true));
            const [audio] = FakeAudio.instances;
            await flush();

            act(() => {
                audio.listeners.get("error")?.();
            });

            expect(audio.pause).toHaveBeenCalled();
        });
    });
});
