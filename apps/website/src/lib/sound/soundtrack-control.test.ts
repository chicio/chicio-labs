import { describe, it, expect } from "vitest";
import type { SoundLevel } from "matrix-design-system";
import { shouldShowSoundtrackControl } from "./soundtrack-control";

const base = { online: true, level: "effects-and-music" as SoundLevel, playing: false, blocked: false, pressed: false };

describe("shouldShowSoundtrackControl", () => {
    it("is hidden while the music is still starting at effects and music", () => {
        expect(shouldShowSoundtrackControl(base)).toBe(false);
    });

    it("is shown while the music plays, to pause it", () => {
        expect(shouldShowSoundtrackControl({ ...base, playing: true })).toBe(true);
    });

    it("is shown when the browser blocked autoplay", () => {
        expect(shouldShowSoundtrackControl({ ...base, blocked: true })).toBe(true);
    });

    it("is shown when the visitor has pressed it, so a paused track can play again", () => {
        expect(shouldShowSoundtrackControl({ ...base, pressed: true })).toBe(true);
    });

    it.each<SoundLevel>(["off", "effects"])("is shown at the lower level %s", (level) => {
        expect(shouldShowSoundtrackControl({ ...base, level })).toBe(true);
    });

    describe("offline", () => {
        it.each<SoundLevel>(["off", "effects", "effects-and-music"])("is never shown at %s", (level) => {
            expect(
                shouldShowSoundtrackControl({
                    online: false,
                    level,
                    playing: true,
                    blocked: true,
                    pressed: true,
                }),
            ).toBe(false);
        });
    });
});
