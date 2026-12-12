import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { FakeAudioBuffer, FakeAudioContext } from "../test-utils/fake-audio-context";
import { resetAudioEngine } from "../sound/audio-engine";
import { resetMatrixBackgroundMusicClips } from "../sound/matrix-background-music-clips";
import { stubUserActivation } from "../test-utils/user-activation";
import { requestMatrixBackgroundMusicSilence } from "../state/matrix-background-music/matrix-background-music-silence";
import { writeSound } from "../state/sound/sound";
import { useMatrixBackgroundMusic } from "./use-matrix-background-music";

const files = { room: "/media/audio/room.mp3", boom: "/media/audio/boom.mp3" };

describe("useMatrixBackgroundMusic", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        resetMatrixBackgroundMusicClips();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.stubGlobal(
            "fetch",
            vi.fn(() => Promise.resolve({ ok: false, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) })),
        );
        FakeAudioContext.decode = (data) => Promise.resolve(new FakeAudioBuffer(1, data.byteLength * 8000, 8000));
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("playing", () => {
        it("plays the music while it is mounted, with no rain anywhere on the page", () => {
            renderHook(() => useMatrixBackgroundMusic(files));
            vi.advanceTimersByTime(400);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(FakeAudioContext.instances[0].oscillators.length).toBeGreaterThan(0);
        });

        it("asks for the two files it is given, and for nothing else", () => {
            renderHook(() => useMatrixBackgroundMusic(files));

            expect(
                vi
                    .mocked(fetch)
                    .mock.calls.map(([url]) => url)
                    .sort(),
            ).toEqual([files.boom, files.room]);
        });

        it("plays the chirps alone when it is given no files, and asks for none", () => {
            renderHook(() => useMatrixBackgroundMusic());
            vi.advanceTimersByTime(400);

            expect(FakeAudioContext.instances[0].oscillators.length).toBeGreaterThan(0);
            expect(fetch).not.toHaveBeenCalled();
        });

        it("stops when it unmounts", async () => {
            const { unmount } = renderHook(() => useMatrixBackgroundMusic(files));
            vi.advanceTimersByTime(400);
            const context = FakeAudioContext.instances[0];

            unmount();
            await Promise.resolve();
            const created = context.oscillators.length;
            context.currentTime += 5;
            vi.advanceTimersByTime(2000);

            expect(context.oscillators).toHaveLength(created);
        });

        it("plays nothing, and opens no audio context, while the Sound Preference is off", () => {
            writeSound("off");
            renderHook(() => useMatrixBackgroundMusic(files));
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("plays nothing while something asks for silence, and plays again when it is released", () => {
            const release = requestMatrixBackgroundMusicSilence();
            renderHook(() => useMatrixBackgroundMusic(files));
            vi.advanceTimersByTime(2000);
            expect(FakeAudioContext.instances).toHaveLength(0);

            release();
            vi.advanceTimersByTime(400);

            expect(FakeAudioContext.instances[0].oscillators.length).toBeGreaterThan(0);
        });

        it("opens no audio context and builds no chain before the visitor's first gesture, then plays after it", () => {
            const userActivation = stubUserActivation(false);

            try {
                renderHook(() => useMatrixBackgroundMusic(files));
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
    });

    describe("a remount", () => {
        it("keeps the same session when the host mounts it twice in a row, as in Strict Mode", async () => {
            renderHook(() => useMatrixBackgroundMusic(files), { wrapper: StrictMode });
            await vi.advanceTimersByTimeAsync(400);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(FakeAudioContext.instances[0].filters).toHaveLength(3);
        });

        it("keeps the same session when the files change, and fetches the new ones the next time the music starts", async () => {
            const { rerender } = renderHook(({ room }) => useMatrixBackgroundMusic({ room }), {
                initialProps: { room: "/a.mp3" },
            });
            await vi.advanceTimersByTimeAsync(400);

            rerender({ room: "/b.mp3" });
            await vi.advanceTimersByTimeAsync(400);

            expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(["/a.mp3"]);
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(FakeAudioContext.instances[0].filters).toHaveLength(3);

            act(() => writeSound("off"));
            await vi.advanceTimersByTimeAsync(400);
            act(() => writeSound("on"));
            await vi.advanceTimersByTimeAsync(400);

            expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(["/a.mp3", "/b.mp3"]);
        });

        it("does not touch the session when it renders again with the same files", async () => {
            const { rerender } = renderHook(() => useMatrixBackgroundMusic({ ...files }));
            await vi.advanceTimersByTimeAsync(400);
            const gains = FakeAudioContext.instances[0].gains.length;

            rerender();
            await vi.advanceTimersByTimeAsync(400);

            expect(FakeAudioContext.instances[0].gains).toHaveLength(gains);
        });
    });
});
