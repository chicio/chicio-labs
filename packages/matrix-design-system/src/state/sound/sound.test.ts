import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { hasChosenSound, nextSoundLevel, readSound, soundChangeEvent, soundLevels, writeSound } from "./sound";

const STORAGE_KEY = "fabrizioduroni_sound";

describe("sound", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("write then read", () => {
        it.each(soundLevels)("round-trips %s", (level) => {
            writeSound(level);

            expect(readSound()).toBe(level);
            expect(hasChosenSound()).toBe(true);
        });

        it("stores the level under the fabrizioduroni_sound key", () => {
            writeSound("effects");

            expect(localStorage.getItem(STORAGE_KEY)).toBe("effects");
        });

        it("dispatches the sound-change event", () => {
            const listener = vi.fn();
            window.addEventListener("sound-change", listener);

            writeSound("effects-and-music");
            window.removeEventListener("sound-change", listener);

            expect(soundChangeEvent).toBe("sound-change");
            expect(listener).toHaveBeenCalledOnce();
        });
    });

    describe("when nothing valid is stored", () => {
        it("reads as effects and music, and not chosen, when absent", () => {
            expect(readSound()).toBe("effects-and-music");
            expect(hasChosenSound()).toBe(false);
        });

        it.each(["", "on", "music", "EFFECTS", "null", "{}"])(
            "reads %j as effects and music and not chosen",
            (value) => {
                localStorage.setItem(STORAGE_KEY, value);

                expect(readSound()).toBe("effects-and-music");
                expect(hasChosenSound()).toBe(false);
            },
        );

        it("reads as effects and music, and not chosen, when localStorage throws", () => {
            vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("denied");
            });

            expect(readSound()).toBe("effects-and-music");
            expect(hasChosenSound()).toBe(false);
        });
    });

    describe("an explicit off", () => {
        it("counts as chosen", () => {
            writeSound("off");

            expect(readSound()).toBe("off");
            expect(hasChosenSound()).toBe(true);
        });
    });

    describe("when localStorage throws on write", () => {
        const blockStorage = () =>
            vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("denied");
            });

        afterEach(() => {
            vi.restoreAllMocks();
            writeSound("effects-and-music");
            localStorage.clear();
        });

        it.each(soundLevels)("keeps %s in memory for the visit, so even off can be chosen", (level) => {
            blockStorage();

            expect(() => writeSound(level)).not.toThrow();

            expect(readSound()).toBe(level);
        });

        it("still dispatches the sound-change event", () => {
            blockStorage();
            const listener = vi.fn();
            window.addEventListener("sound-change", listener);

            writeSound("off");
            window.removeEventListener("sound-change", listener);

            expect(listener).toHaveBeenCalledOnce();
        });

        it("keeps the default until the visitor chooses", () => {
            blockStorage();

            expect(readSound()).toBe("effects-and-music");
        });

        it("forgets the level kept in memory once a level can be stored again", () => {
            const blocked = blockStorage();
            writeSound("off");
            blocked.mockRestore();

            writeSound("effects");
            localStorage.clear();

            expect(readSound()).toBe("effects-and-music");
        });

        it("prefers a stored level to the one kept in memory", () => {
            const blocked = blockStorage();
            writeSound("off");
            blocked.mockRestore();
            localStorage.setItem(STORAGE_KEY, "effects");

            expect(readSound()).toBe("effects");
        });
    });

    describe("nextSoundLevel", () => {
        it("cycles off, effects, effects-and-music, off", () => {
            expect(nextSoundLevel("off")).toBe("effects");
            expect(nextSoundLevel("effects")).toBe("effects-and-music");
            expect(nextSoundLevel("effects-and-music")).toBe("off");
        });

        it("has period 3 from every level", () => {
            soundLevels.forEach((level) => {
                expect(nextSoundLevel(nextSoundLevel(nextSoundLevel(level)))).toBe(level);
            });
        });
    });
});
