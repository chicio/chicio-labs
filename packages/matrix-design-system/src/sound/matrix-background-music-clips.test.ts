import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioBuffer, FakeAudioContext } from "../test-utils/fake-audio-context";
import {
    claimMatrixBackgroundMusicBoom,
    loadMatrixBackgroundMusicClip,
    resetMatrixBackgroundMusicClips,
} from "./matrix-background-music-clips";

describe("Matrix Background Music clips", () => {
    let context: AudioContext;
    let fetchMock: ReturnType<typeof vi.fn>;

    const respond = (body: ArrayBuffer = new ArrayBuffer(4), ok = true) => {
        fetchMock.mockResolvedValue({ ok, arrayBuffer: () => Promise.resolve(body) });
    };

    beforeEach(() => {
        FakeAudioContext.reset();
        resetMatrixBackgroundMusicClips();
        sessionStorage.clear();
        context = new FakeAudioContext() as unknown as AudioContext;
        fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe("loadMatrixBackgroundMusicClip", () => {
        it("fetches the URL and decodes what it gets on the context", async () => {
            const body = new ArrayBuffer(12);
            const decoded = new FakeAudioBuffer(1, 8000, 8000);
            respond(body);
            FakeAudioContext.decode = () => Promise.resolve(decoded);

            const clip = await loadMatrixBackgroundMusicClip(context, "/room.mp3");

            expect(fetchMock).toHaveBeenCalledWith("/room.mp3");
            expect(context.decodeAudioData).toHaveBeenCalledWith(body);
            expect(clip).toBe(decoded);
        });

        it.each([
            ["undefined", undefined],
            ["empty", ""],
        ])("answers null for a URL that is %s, asking for nothing", async (_, url) => {
            expect(await loadMatrixBackgroundMusicClip(context, url)).toBeNull();
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("fetches and decodes each URL once, however often it is asked, and keeps the answer", async () => {
            respond();

            const [first, second] = await Promise.all([
                loadMatrixBackgroundMusicClip(context, "/room.mp3"),
                loadMatrixBackgroundMusicClip(context, "/room.mp3"),
            ]);
            const third = await loadMatrixBackgroundMusicClip(context, "/room.mp3");

            expect(first).not.toBeNull();
            expect(second).toBe(first);
            expect(third).toBe(first);
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
        });

        it("keeps each URL apart", async () => {
            respond();

            await loadMatrixBackgroundMusicClip(context, "/room.mp3");
            await loadMatrixBackgroundMusicClip(context, "/boom.mp3");

            expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/room.mp3", "/boom.mp3"]);
        });

        it("answers null for a file that is not found, and never asks again", async () => {
            respond(new ArrayBuffer(4), false);

            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();
            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).not.toHaveBeenCalled();
        });

        it("answers null for a request the network aborts, and never asks again", async () => {
            fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();
            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("answers null for a body that cannot be read", async () => {
            fetchMock.mockResolvedValue({ ok: true, arrayBuffer: () => Promise.reject(new Error("cut off")) });

            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();
        });

        it("answers null for a file that cannot be decoded, and never asks again", async () => {
            respond();
            FakeAudioContext.decode = () => Promise.reject(new DOMException("bad data", "EncodingError"));

            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();
            expect(await loadMatrixBackgroundMusicClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
        });

        it("asks again after the clips are reset", async () => {
            respond();
            await loadMatrixBackgroundMusicClip(context, "/room.mp3");

            resetMatrixBackgroundMusicClips();
            await loadMatrixBackgroundMusicClip(context, "/room.mp3");

            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("claimMatrixBackgroundMusicBoom", () => {
        it("is true once per page load and false from then on", () => {
            expect(claimMatrixBackgroundMusicBoom()).toBe(true);
            expect(claimMatrixBackgroundMusicBoom()).toBe(false);
            expect(claimMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is true for the first one in a tab that has just opened", async () => {
            vi.resetModules();
            const fresh = await import("./matrix-background-music-clips");

            expect(fresh.claimMatrixBackgroundMusicBoom()).toBe(true);
            expect(fresh.claimMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is false in a second page load of the same tab, which shares its sessionStorage", async () => {
            expect(claimMatrixBackgroundMusicBoom()).toBe(true);

            vi.resetModules();
            const reloaded = await import("./matrix-background-music-clips");

            expect(reloaded.claimMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is true again in a new tab, which starts with an empty sessionStorage", async () => {
            expect(claimMatrixBackgroundMusicBoom()).toBe(true);

            sessionStorage.clear();
            vi.resetModules();
            const another = await import("./matrix-background-music-clips");

            expect(another.claimMatrixBackgroundMusicBoom()).toBe(true);
        });

        it("remembers the tab's boom under a fabrizioduroni_ key", () => {
            claimMatrixBackgroundMusicBoom();

            const keys = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index));
            expect(keys).toHaveLength(1);
            expect(keys[0]).toMatch(/^fabrizioduroni_/);
        });

        it("is once per page load when sessionStorage throws, and never throws", async () => {
            vi.stubGlobal("sessionStorage", {
                getItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
                setItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
            });

            expect(claimMatrixBackgroundMusicBoom()).toBe(true);
            expect(claimMatrixBackgroundMusicBoom()).toBe(false);

            vi.resetModules();
            const reloaded = await import("./matrix-background-music-clips");

            expect(reloaded.claimMatrixBackgroundMusicBoom()).toBe(true);
        });

        it("is once per page load when sessionStorage is not there at all", () => {
            vi.stubGlobal("sessionStorage", undefined);

            expect(claimMatrixBackgroundMusicBoom()).toBe(true);
            expect(claimMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is true again after the clips are reset, in the same tab, as the page's own claim is forgotten", () => {
            claimMatrixBackgroundMusicBoom();
            sessionStorage.clear();

            resetMatrixBackgroundMusicClips();

            expect(claimMatrixBackgroundMusicBoom()).toBe(true);
        });
    });
});
