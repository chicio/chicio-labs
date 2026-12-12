import { describe, it, expect } from "vitest";
import { shouldPlayMatrixBackgroundMusic } from "./matrix-background-music-gate";
import type { MatrixBackgroundMusicGate } from "./matrix-background-music-gate";

const allConditionsMet: MatrixBackgroundMusicGate = {
    sound: "on",
    hidden: false,
    silenced: false,
};

describe("shouldPlayMatrixBackgroundMusic", () => {
    it("plays when every condition is met", () => {
        expect(shouldPlayMatrixBackgroundMusic(allConditionsMet)).toBe(true);
    });

    it.each([
        ["the Sound Preference is off", { sound: "off" }],
        ["the tab is hidden", { hidden: true }],
        ["silence has been asked for", { silenced: true }],
    ] as const)("does not play when %s", (_, change) => {
        expect(shouldPlayMatrixBackgroundMusic({ ...allConditionsMet, ...change })).toBe(false);
    });

    it("plays for exactly one of the combinations", () => {
        const booleans = [true, false];
        const playing = (["on", "off"] as const)
            .flatMap((sound) => booleans.flatMap((hidden) => booleans.map((silenced) => ({ sound, hidden, silenced }))))
            .filter(shouldPlayMatrixBackgroundMusic);

        expect(playing).toEqual([allConditionsMet]);
    });
});
