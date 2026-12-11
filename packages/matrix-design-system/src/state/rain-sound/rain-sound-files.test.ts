import { describe, it, expect, afterEach } from "vitest";
import { configureRainSoundFiles, readRainSoundFiles } from "./rain-sound-files";

describe("rain sound files", () => {
    const releases: Array<() => void> = [];

    afterEach(() => {
        releases.splice(0).forEach((release) => release());
    });

    it("has no file until the host gives them", () => {
        expect(readRainSoundFiles()).toEqual({});
    });

    it("keeps the two URLs the host gives, both optional", () => {
        releases.push(configureRainSoundFiles({ room: "/room.mp3", boom: "/boom.mp3" }));
        expect(readRainSoundFiles()).toEqual({ room: "/room.mp3", boom: "/boom.mp3" });

        releases.push(configureRainSoundFiles({ room: "/only-room.mp3" }));
        expect(readRainSoundFiles()).toEqual({ room: "/only-room.mp3" });
    });

    it("is not changed afterwards by the object the host passed", () => {
        const given = { room: "/room.mp3" };
        releases.push(configureRainSoundFiles(given));

        given.room = "/other.mp3";

        expect(readRainSoundFiles()).toEqual({ room: "/room.mp3" });
    });

    it("takes the URLs back when released", () => {
        const release = configureRainSoundFiles({ room: "/room.mp3" });

        release();

        expect(readRainSoundFiles()).toEqual({});
    });

    it("never takes back newer URLs when an older release is called", () => {
        const first = configureRainSoundFiles({ room: "/first.mp3" });
        releases.push(configureRainSoundFiles({ room: "/second.mp3" }));

        first();

        expect(readRainSoundFiles()).toEqual({ room: "/second.mp3" });
    });
});
