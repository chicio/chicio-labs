import type { SoundLevel } from "../state/sound/sound";

export interface RainSoundGate {
    switchedOn: boolean;
    level: SoundLevel;
    hidden: boolean;
    falling: boolean;
    silenced: boolean;
}

/** The Rain Sound plays only while its switch is on, at effects and music, in a visible tab, over falling rain, unasked to be silent. */
export const shouldPlayRainSound = ({ switchedOn, level, hidden, falling, silenced }: RainSoundGate): boolean =>
    switchedOn && level === "effects-and-music" && !hidden && falling && !silenced;
