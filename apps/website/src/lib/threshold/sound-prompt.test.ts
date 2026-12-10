import { describe, expect, it } from "vitest";
import { loadCommand, soundPromptKey } from "./sound-prompt";

describe("sound-prompt", () => {
    describe("soundPromptKey", () => {
        it.each(["y", "Y", "Enter"])("answers effects and music on %s", (key) => {
            expect(soundPromptKey(key)).toEqual({ answer: "effects-and-music" });
        });

        it.each(["n", "N"])("answers off on %s", (key) => {
            expect(soundPromptKey(key)).toEqual({ answer: "off" });
        });

        it("aborts on Escape", () => {
            expect(soundPromptKey("Escape")).toEqual({ abort: true });
        });

        it.each(["a", " ", "Tab", "ArrowUp", "yes", ""])("ignores %j", (key) => {
            expect(soundPromptKey(key)).toBeNull();
        });
    });

    describe("loadCommand", () => {
        it("turns a display name into a shell word", () => {
            expect(loadCommand("Final Fantasy VII")).toBe("load final_fantasy_vii");
        });

        it("collapses punctuation and trims separators", () => {
            expect(loadCommand("  Chrono: Trigger!! ")).toBe("load chrono_trigger");
        });

        it.each(["Final Fantasy VII", "A  B", "x-y.z", "ÀB c", "9 lives"])(
            "always yields a load command for %j",
            (name) => {
                expect(loadCommand(name)).toMatch(/^load [a-z0-9_]*$/);
            },
        );
    });
});
