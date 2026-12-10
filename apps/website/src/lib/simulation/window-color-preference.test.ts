import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readWindowColor, windowColorChangeEvent, writeWindowColor } from "./window-color-preference";
import { windowColors } from "./window-color";

const STORAGE_KEY = "fabrizioduroni_simulation-window-color";

describe("window-color-preference", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("readWindowColor", () => {
        it("is Mako when nothing is stored", () => {
            expect(readWindowColor()).toBe("mako");
        });

        it("is Mako for an unrecognised stored value", () => {
            localStorage.setItem(STORAGE_KEY, "pink");

            expect(readWindowColor()).toBe("mako");
        });

        it("reads a stored preset", () => {
            localStorage.setItem(STORAGE_KEY, "gold");

            expect(readWindowColor()).toBe("gold");
        });

        it("is Mako when localStorage throws", () => {
            vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("denied");
            });

            expect(readWindowColor()).toBe("mako");
        });
    });

    describe("writeWindowColor", () => {
        it("stores the preset under its own key", () => {
            writeWindowColor("amethyst");

            expect(localStorage.getItem(STORAGE_KEY)).toBe("amethyst");
        });

        it("round-trips every preset", () => {
            for (const color of windowColors) {
                writeWindowColor(color.name);

                expect(readWindowColor()).toBe(color.name);
            }
        });

        it("dispatches the change event", () => {
            const listener = vi.fn();
            window.addEventListener(windowColorChangeEvent, listener);

            writeWindowColor("crimson");

            window.removeEventListener(windowColorChangeEvent, listener);
            expect(listener).toHaveBeenCalledOnce();
        });

        it("stores the preset without a window to notify", () => {
            vi.stubGlobal("window", undefined);

            expect(() => writeWindowColor("gold")).not.toThrow();

            vi.unstubAllGlobals();
            expect(localStorage.getItem(STORAGE_KEY)).toBe("gold");
        });

        it("does not throw, nor dispatch, when localStorage throws", () => {
            const listener = vi.fn();
            window.addEventListener(windowColorChangeEvent, listener);
            vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("denied");
            });

            expect(() => writeWindowColor("crimson")).not.toThrow();

            window.removeEventListener(windowColorChangeEvent, listener);
            expect(listener).not.toHaveBeenCalled();
        });
    });
});
