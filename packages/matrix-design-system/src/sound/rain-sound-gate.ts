import type { SoundPreference } from "../state/sound/sound";

export interface RainSoundGate {
    sound: SoundPreference;
    hidden: boolean;
    falling: boolean;
    silenced: boolean;
}

/**
 * The Rain Sound plays wherever the rain falls: when the Sound Preference is on, the tab is visible, some rain is
 * falling and nothing has asked for silence.
 */
export const shouldPlayRainSound = ({ sound, hidden, falling, silenced }: RainSoundGate): boolean =>
    sound === "on" && !hidden && falling && !silenced;
