import { describe, it, expect } from "vitest";
import { shouldPlayRainSound } from "./rain-sound-gate";
import type { RainSoundGate } from "./rain-sound-gate";
import { soundLevels } from "../state/sound/sound";
import type { SoundLevel } from "../state/sound/sound";

const allConditionsMet: RainSoundGate = {
    switchedOn: true,
    paused: false,
    requested: false,
    requestedAtAnyLevel: false,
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
        ["the visitor paused it on the page that requested it", { paused: true }],
        [
            "the visitor paused it, even asked for at any level",
            { paused: true, requested: true, requestedAtAnyLevel: true },
        ],
        ["the level is effects only", { level: "effects" }],
        ["the level is off", { level: "off" }],
        ["the tab is hidden", { hidden: true }],
        ["no rain is falling", { falling: false }],
        ["silence has been asked for", { silenced: true }],
    ] as const)("does not play when %s", (_, change) => {
        expect(shouldPlayRainSound({ ...allConditionsMet, ...change })).toBe(false);
    });

    describe("a page that requested it", () => {
        const requestedOnly: RainSoundGate = { ...allConditionsMet, switchedOn: false, requested: true };

        it("plays without the switch", () => {
            expect(shouldPlayRainSound(requestedOnly)).toBe(true);
        });

        it.each<SoundLevel>(["off", "effects"])("starts on its own only at effects and music, not at %s", (level) => {
            expect(shouldPlayRainSound({ ...requestedOnly, level })).toBe(false);
        });

        it.each<SoundLevel>(["off", "effects", "effects-and-music"])(
            "plays at %s once the visitor pressed Play",
            (level) => {
                expect(shouldPlayRainSound({ ...requestedOnly, level, requestedAtAnyLevel: true })).toBe(true);
            },
        );

        it.each([
            ["the tab is hidden", { hidden: true }],
            ["no rain is falling", { falling: false }],
            ["silence has been asked for", { silenced: true }],
        ] as const)("does not play when %s, explicit Play included", (_, change) => {
            expect(shouldPlayRainSound({ ...requestedOnly, requestedAtAnyLevel: true, ...change })).toBe(false);
        });

        it("does not play for an explicit Play nobody requested", () => {
            expect(
                shouldPlayRainSound({
                    ...allConditionsMet,
                    switchedOn: false,
                    level: "off",
                    requestedAtAnyLevel: true,
                }),
            ).toBe(false);
        });
    });

    it("plays for exactly one of the combinations without a request", () => {
        const booleans = [true, false];
        const playing = soundLevels
            .flatMap((level) =>
                booleans.flatMap((switchedOn) =>
                    booleans.flatMap((hidden) =>
                        booleans.flatMap((falling) =>
                            booleans.map((silenced) => ({
                                ...allConditionsMet,
                                switchedOn,
                                level,
                                hidden,
                                falling,
                                silenced,
                            })),
                        ),
                    ),
                ),
            )
            .filter(shouldPlayRainSound);

        expect(playing).toEqual([allConditionsMet]);
    });
});
