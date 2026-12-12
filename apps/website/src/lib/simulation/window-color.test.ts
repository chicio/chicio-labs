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
        it("has the six presets of the library, with the values of its tokens.css", () => {
            expect(windowColors).toEqual([
                {
                    name: "classic-blue",
                    label: "Classic Blue",
                    corners: { topLeft: "#0000b0", topRight: "#000080", bottomLeft: "#000050", bottomRight: "#000020" },
                },
                {
                    name: "mako",
                    label: "Mako",
                    corners: { topLeft: "#007458", topRight: "#005442", bottomLeft: "#003428", bottomRight: "#001812" },
                },
                {
                    name: "crimson",
                    label: "Crimson",
                    corners: { topLeft: "#941628", topRight: "#6e1020", bottomLeft: "#440814", bottomRight: "#20040a" },
                },
                {
                    name: "amethyst",
                    label: "Amethyst",
                    corners: { topLeft: "#5c1c94", topRight: "#421270", bottomLeft: "#280a48", bottomRight: "#120424" },
                },
                {
                    name: "midnight",
                    label: "Midnight",
                    corners: { topLeft: "#242636", topRight: "#181a26", bottomLeft: "#10121c", bottomRight: "#06070c" },
                },
                {
                    name: "gold",
                    label: "Gold",
                    corners: { topLeft: "#8a6410", topRight: "#684a0c", bottomLeft: "#402c06", bottomRight: "#1e1402" },
                },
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
