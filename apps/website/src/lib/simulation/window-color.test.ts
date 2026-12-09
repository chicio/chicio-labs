import { describe, it, expect } from "vitest";
import {
    defaultWindowColorName,
    isWindowColorName,
    windowColorOf,
    windowColors,
    windowColorVariables,
} from "./window-color";

describe("window-color", () => {
    describe("windowColors", () => {
        it("has the six presets of the library", () => {
            expect(windowColors.map((color) => color.label)).toEqual([
                "Classic Blue",
                "Mako",
                "Crimson",
                "Amethyst",
                "Midnight",
                "Gold",
            ]);
        });

        it("gives every preset four hex corners and a unique name", () => {
            for (const color of windowColors) {
                expect(Object.values(color.corners)).toHaveLength(4);

                for (const corner of Object.values(color.corners)) {
                    expect(corner).toMatch(/^#[0-9a-f]{6}$/);
                }
            }

            expect(new Set(windowColors.map((color) => color.name)).size).toBe(windowColors.length);
        });

        it("has Mako as the default", () => {
            expect(defaultWindowColorName).toBe("mako");
        });
    });

    describe("isWindowColorName", () => {
        it("accepts every preset name and nothing else", () => {
            for (const color of windowColors) {
                expect(isWindowColorName(color.name)).toBe(true);
            }

            expect(isWindowColorName("pink")).toBe(false);
            expect(isWindowColorName(null)).toBe(false);
        });
    });

    describe("windowColorOf", () => {
        it("finds a preset by name", () => {
            expect(windowColorOf("crimson").label).toBe("Crimson");
        });

        it("falls back to Mako for an unknown value", () => {
            expect(windowColorOf("pink").name).toBe("mako");
            expect(windowColorOf(undefined).name).toBe("mako");
        });
    });

    describe("windowColorVariables", () => {
        it("sets the four corner variables of the library", () => {
            expect(windowColorVariables("mako")).toEqual({
                "--mako-win-tl": "#007458",
                "--mako-win-tr": "#005442",
                "--mako-win-bl": "#003428",
                "--mako-win-br": "#001812",
            });
        });

        it("uses Mako for an unknown name", () => {
            expect(windowColorVariables("pink")).toEqual(windowColorVariables("mako"));
        });
    });
});
