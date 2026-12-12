import { describe, it, expect } from "vitest";
import { terminalSoundForKey } from "./terminal-key-sound";

const press = (key: string, modifiers: { ctrlKey?: boolean; metaKey?: boolean } = {}) =>
    terminalSoundForKey({ key, ctrlKey: false, metaKey: false, ...modifiers });

describe("terminalSoundForKey", () => {
    describe("typing", () => {
        it.each(["a", "Z", "0", " ", "-", "/", "~", "é", "😀"])("clicks for the printable character %j", (key) => {
            expect(press(key)).toBe("key");
        });

        it("clicks for Backspace", () => {
            expect(press("Backspace")).toBe("key");
        });
    });

    describe("Enter", () => {
        it("gives the Enter sound", () => {
            expect(press("Enter")).toBe("enter");
        });

        it("gives the Enter sound even with a modifier held", () => {
            expect(press("Enter", { ctrlKey: true })).toBe("enter");
            expect(press("Enter", { metaKey: true })).toBe("enter");
        });
    });

    describe("silence", () => {
        it.each([
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
            "Escape",
            "Shift",
            "Control",
            "Alt",
            "Meta",
            "CapsLock",
            "Tab",
            "Dead",
            "Process",
            "F5",
            "Home",
            "Delete",
        ])("never makes a sound for %s", (key) => {
            expect(press(key)).toBeNull();
        });

        it("is silent for a shortcut: a printable key with Ctrl or Cmd held", () => {
            expect(press("a", { ctrlKey: true })).toBeNull();
            expect(press("c", { metaKey: true })).toBeNull();
        });

        it("is silent for an empty key", () => {
            expect(press("")).toBeNull();
        });
    });

    it("gives the same sound for the same key", () => {
        expect(press("x")).toBe(press("x"));
    });
});
