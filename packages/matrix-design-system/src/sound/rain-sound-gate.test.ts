import { describe, it, expect } from "vitest";
import { shouldPlayRainSound } from "./rain-sound-gate";
import type { RainSoundGate } from "./rain-sound-gate";

const allConditionsMet: RainSoundGate = {
    sound: "on",
    hidden: false,
    falling: true,
    silenced: false,
};

describe("shouldPlayRainSound", () => {
    it("plays when every condition is met", () => {
        expect(shouldPlayRainSound(allConditionsMet)).toBe(true);
    });

    it.each([
        ["the Sound Preference is off", { sound: "off" }],
        ["the tab is hidden", { hidden: true }],
        ["no rain is falling", { falling: false }],
        ["silence has been asked for", { silenced: true }],
    ] as const)("does not play when %s", (_, change) => {
        expect(shouldPlayRainSound({ ...allConditionsMet, ...change })).toBe(false);
    });

    it("plays for exactly one of the combinations", () => {
        const booleans = [true, false];
        const playing = (["on", "off"] as const)
            .flatMap((sound) =>
                booleans.flatMap((hidden) =>
                    booleans.flatMap((falling) => booleans.map((silenced) => ({ sound, hidden, falling, silenced }))),
                ),
            )
            .filter(shouldPlayRainSound);

        expect(playing).toEqual([allConditionsMet]);
    });
});
