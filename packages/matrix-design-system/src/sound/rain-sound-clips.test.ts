import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioBuffer, FakeAudioContext } from "../test-utils/fake-audio-context";
import { claimRainSoundBoom, loadRainSoundClip, resetRainSoundClips } from "./rain-sound-clips";

describe("rain sound clips", () => {
    let context: AudioContext;
    let fetchMock: ReturnType<typeof vi.fn>;

    const respond = (body: ArrayBuffer = new ArrayBuffer(4), ok = true) => {
        fetchMock.mockResolvedValue({ ok, arrayBuffer: () => Promise.resolve(body) });
    };

    beforeEach(() => {
        FakeAudioContext.reset();
        resetRainSoundClips();
        context = new FakeAudioContext() as unknown as AudioContext;
        fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("loadRainSoundClip", () => {
        it("fetches the URL and decodes what it gets on the context", async () => {
            const body = new ArrayBuffer(12);
            const decoded = new FakeAudioBuffer(1, 8000, 8000);
            respond(body);
            FakeAudioContext.decode = () => Promise.resolve(decoded);

            const clip = await loadRainSoundClip(context, "/room.mp3");

            expect(fetchMock).toHaveBeenCalledWith("/room.mp3");
            expect(context.decodeAudioData).toHaveBeenCalledWith(body);
            expect(clip).toBe(decoded);
        });

        it.each([
            ["undefined", undefined],
            ["empty", ""],
        ])("answers null for a URL that is %s, asking for nothing", async (_, url) => {
            expect(await loadRainSoundClip(context, url)).toBeNull();
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it("fetches and decodes each URL once, however often it is asked, and keeps the answer", async () => {
            respond();

            const [first, second] = await Promise.all([
                loadRainSoundClip(context, "/room.mp3"),
                loadRainSoundClip(context, "/room.mp3"),
            ]);
            const third = await loadRainSoundClip(context, "/room.mp3");

            expect(first).not.toBeNull();
            expect(second).toBe(first);
            expect(third).toBe(first);
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
        });

        it("keeps each URL apart", async () => {
            respond();

            await loadRainSoundClip(context, "/room.mp3");
            await loadRainSoundClip(context, "/boom.mp3");

            expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/room.mp3", "/boom.mp3"]);
        });

        it("answers null for a file that is not found, and never asks again", async () => {
            respond(new ArrayBuffer(4), false);

            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();
            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).not.toHaveBeenCalled();
        });

        it("answers null for a request the network aborts, and never asks again", async () => {
            fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();
            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("answers null for a body that cannot be read", async () => {
            fetchMock.mockResolvedValue({ ok: true, arrayBuffer: () => Promise.reject(new Error("cut off")) });

            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();
        });

        it("answers null for a file that cannot be decoded, and never asks again", async () => {
            respond();
            FakeAudioContext.decode = () => Promise.reject(new DOMException("bad data", "EncodingError"));

            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();
            expect(await loadRainSoundClip(context, "/room.mp3")).toBeNull();

            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
        });

        it("asks again after the clips are reset", async () => {
            respond();
            await loadRainSoundClip(context, "/room.mp3");

            resetRainSoundClips();
            await loadRainSoundClip(context, "/room.mp3");

            expect(fetchMock).toHaveBeenCalledTimes(2);
        });
    });

    describe("claimRainSoundBoom", () => {
        it("is true once per page load and false from then on", () => {
            expect(claimRainSoundBoom()).toBe(true);
            expect(claimRainSoundBoom()).toBe(false);
            expect(claimRainSoundBoom()).toBe(false);
        });

        it("is true for the first one in a page that has just loaded", async () => {
            vi.resetModules();
            const fresh = await import("./rain-sound-clips");

            expect(fresh.claimRainSoundBoom()).toBe(true);
            expect(fresh.claimRainSoundBoom()).toBe(false);
        });

        it("is true again after the clips are reset", () => {
            claimRainSoundBoom();

            resetRainSoundClips();

            expect(claimRainSoundBoom()).toBe(true);
        });
    });
});
