import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { hasChosenSound, oppositeSound, readSound, soundChangeEvent, writeSound } from "./sound";
import type { SoundPreference } from "./sound";

const STORAGE_KEY = "fabrizioduroni_sound";

const preferences: SoundPreference[] = ["on", "off"];

describe("sound", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("write then read", () => {
        it.each(preferences)("round-trips %s", (preference) => {
            writeSound(preference);

            expect(readSound()).toBe(preference);
            expect(hasChosenSound()).toBe(true);
        });

        it.each(preferences)("stores %s under the fabrizioduroni_sound key", (preference) => {
            writeSound(preference);

            expect(localStorage.getItem(STORAGE_KEY)).toBe(preference);
        });

        it("dispatches the sound-change event", () => {
            const listener = vi.fn();
            window.addEventListener("sound-change", listener);

            writeSound("on");
            window.removeEventListener("sound-change", listener);

            expect(soundChangeEvent).toBe("sound-change");
            expect(listener).toHaveBeenCalledOnce();
        });
    });

    describe("until the visitor chooses", () => {
        it("reads as on, and not chosen, when nothing is stored", () => {
            expect(readSound()).toBe("on");
            expect(hasChosenSound()).toBe(false);
        });

        it("reads as on, and not chosen, when localStorage throws", () => {
            vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("denied");
            });

            expect(readSound()).toBe("on");
            expect(hasChosenSound()).toBe(false);
        });
    });

    describe("what is stored", () => {
        it("reads a stored off as off, and as chosen", () => {
            localStorage.setItem(STORAGE_KEY, "off");

            expect(readSound()).toBe("off");
            expect(hasChosenSound()).toBe(true);
        });

        it.each(["on", "effects", "effects-and-music", "", "OFF", "{}"])("reads %j as on, and as chosen", (value) => {
            localStorage.setItem(STORAGE_KEY, value);

            expect(readSound()).toBe("on");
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
            writeSound("on");
            localStorage.clear();
        });

        it.each(preferences)("keeps %s in memory for the visit, so even off can be chosen", (preference) => {
            blockStorage();

            expect(() => writeSound(preference)).not.toThrow();

            expect(readSound()).toBe(preference);
        });

        it("still dispatches the sound-change event", () => {
            blockStorage();
            const listener = vi.fn();
            window.addEventListener("sound-change", listener);

            writeSound("off");
            window.removeEventListener("sound-change", listener);

            expect(listener).toHaveBeenCalledOnce();
        });

        it("keeps on until the visitor chooses", () => {
            blockStorage();

            expect(readSound()).toBe("on");
        });

        it("forgets the choice kept in memory once it can be stored again", () => {
            const blocked = blockStorage();
            writeSound("off");
            blocked.mockRestore();

            writeSound("on");
            localStorage.clear();

            expect(readSound()).toBe("on");
        });

        it("prefers a stored value to the one kept in memory", () => {
            const blocked = blockStorage();
            writeSound("off");
            blocked.mockRestore();
            localStorage.setItem(STORAGE_KEY, "on");

            expect(readSound()).toBe("on");
        });
    });

    describe("oppositeSound", () => {
        it("flips on and off", () => {
            expect(oppositeSound("on")).toBe("off");
            expect(oppositeSound("off")).toBe("on");
        });
    });
});
