import { describe, it, expect } from "vitest";
import { shouldPlayRainSound } from "./rain-sound-gate";
import type { RainSoundGate } from "./rain-sound-gate";
import { soundLevels } from "../state/sound/sound";

const allConditionsMet: RainSoundGate = {
    switchedOn: true,
    level: "effects-and-music",
    hidden: false,
    falling: true,
    silenced: false,
};

describe("shouldPlayRainSound", () => {
    it("plays when every condition is met", () => {
        expect(shouldPlayRainSound(allConditionsMet)).toBe(true);
    });

    it.each([
        ["its switch is off", { switchedOn: false }],
        ["the level is effects only", { level: "effects" }],
        ["the level is off", { level: "off" }],
        ["the tab is hidden", { hidden: true }],
        ["no rain is falling", { falling: false }],
        ["silence has been asked for", { silenced: true }],
    ] as const)("does not play when %s", (_, change) => {
        expect(shouldPlayRainSound({ ...allConditionsMet, ...change })).toBe(false);
    });

    it("plays for exactly one of the 96 combinations", () => {
        const booleans = [true, false];
        const playing = soundLevels
            .flatMap((level) =>
                booleans.flatMap((switchedOn) =>
                    booleans.flatMap((hidden) =>
                        booleans.flatMap((falling) =>
                            booleans.map((silenced) => ({ switchedOn, level, hidden, falling, silenced })),
                        ),
                    ),
                ),
            )
            .filter(shouldPlayRainSound);

        expect(playing).toEqual([allConditionsMet]);
    });
});
