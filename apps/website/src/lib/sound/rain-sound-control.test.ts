import { describe, it, expect } from "vitest";
import type { SoundLevel } from "matrix-design-system";
import { shouldShowRainSoundControl } from "./rain-sound-control";

const base = {
    falling: true,
    level: "effects-and-music" as SoundLevel,
    playing: false,
    blocked: false,
    pressed: false,
};

describe("shouldShowRainSoundControl", () => {
    it("is hidden while the rain sound is still starting at effects and music", () => {
        expect(shouldShowRainSoundControl(base)).toBe(false);
    });

    it("is shown while the rain sound plays, to pause it", () => {
        expect(shouldShowRainSoundControl({ ...base, playing: true })).toBe(true);
    });

    it("is shown while the browser has not let audio start yet", () => {
        expect(shouldShowRainSoundControl({ ...base, blocked: true })).toBe(true);
    });

    it("is shown once the visitor has pressed it, so a paused rain sound can play again", () => {
        expect(shouldShowRainSoundControl({ ...base, pressed: true })).toBe(true);
    });

    it.each<SoundLevel>(["off", "effects"])("is shown at the lower level %s", (level) => {
        expect(shouldShowRainSoundControl({ ...base, level })).toBe(true);
    });

    describe("with no rain falling", () => {
        it.each<SoundLevel>(["off", "effects", "effects-and-music"])("is never shown at %s", (level) => {
            [true, false].forEach((playing) =>
                [true, false].forEach((blocked) =>
                    [true, false].forEach((pressed) => {
                        expect(shouldShowRainSoundControl({ falling: false, level, playing, blocked, pressed })).toBe(
                            false,
                        );
                    }),
                ),
            );
        });
    });
});
