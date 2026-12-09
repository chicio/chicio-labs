import { afterEach, describe, expect, it, vi } from "vitest";
import { playSwirlSound } from "./play-swirl-sound";

const stubAudio = (play: () => unknown) => {
    const instances: { url: string; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> }[] = [];

    class FakeAudio {
        readonly play = vi.fn(play);
        readonly pause = vi.fn();
        readonly addEventListener = vi.fn();

        constructor(readonly url: string) {
            instances.push(this);
        }
    }

    vi.stubGlobal("Audio", FakeAudio);

    return instances;
};

describe("playSwirlSound", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("plays the file it is given", () => {
        const instances = stubAudio(() => Promise.resolve());

        playSwirlSound("/media/audio/swirl.mp3");

        expect(instances).toHaveLength(1);
        expect(instances[0].url).toBe("/media/audio/swirl.mp3");
        expect(instances[0].play).toHaveBeenCalledTimes(1);
    });

    it("returns a function that stops the sound", () => {
        const instances = stubAudio(() => Promise.resolve());

        const stop = playSwirlSound("/swirl.mp3");
        stop();

        expect(instances[0].pause).toHaveBeenCalledTimes(1);
    });

    it("stays silent when play() is rejected", async () => {
        const rejection = vi.fn();
        process.once("unhandledRejection", rejection);
        stubAudio(() => Promise.reject(new Error("NotSupportedError")));

        expect(() => playSwirlSound("/missing.mp3")).not.toThrow();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(rejection).not.toHaveBeenCalled();
        process.off("unhandledRejection", rejection);
    });

    it("copes with a play() that returns nothing", () => {
        stubAudio(() => undefined);

        expect(() => playSwirlSound("/swirl.mp3")).not.toThrow();
    });

    it("stays silent when audio cannot be created at all", () => {
        vi.stubGlobal(
            "Audio",
            class {
                constructor() {
                    throw new Error("no audio");
                }
            },
        );

        const stop = playSwirlSound("/swirl.mp3");

        expect(() => stop()).not.toThrow();
    });
});
