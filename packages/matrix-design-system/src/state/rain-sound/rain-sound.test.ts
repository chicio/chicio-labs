import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { rainSoundChangeEvent, readRainSound, writeRainSound } from "./rain-sound";

describe("rain sound switch", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("is off until the visitor turns it on", () => {
        expect(readRainSound()).toBe(false);
    });

    it("round-trips on and off", () => {
        writeRainSound(true);
        expect(readRainSound()).toBe(true);

        writeRainSound(false);
        expect(readRainSound()).toBe(false);
        expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBe("off");
    });

    it("lives in its own fabrizioduroni_rain-sound key", () => {
        writeRainSound(true);

        expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBe("on");
        expect(localStorage.getItem("fabrizioduroni_matrix-rain-settings")).toBeNull();
    });

    it("dispatches its own change event, and not the Sound Preference's", () => {
        const own = vi.fn();
        const preference = vi.fn();
        window.addEventListener("rain-sound-change", own);
        window.addEventListener("sound-change", preference);

        writeRainSound(true);
        window.removeEventListener("rain-sound-change", own);
        window.removeEventListener("sound-change", preference);

        expect(rainSoundChangeEvent).toBe("rain-sound-change");
        expect(own).toHaveBeenCalledOnce();
        expect(preference).not.toHaveBeenCalled();
    });

    it.each(["", "true", "ON", "1", "{}"])("reads %j as off", (value) => {
        localStorage.setItem("fabrizioduroni_rain-sound", value);

        expect(readRainSound()).toBe(false);
    });

    it("reads as off when localStorage throws", () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("denied");
        });

        expect(readRainSound()).toBe(false);
    });
});
