import type { SoundPreference } from "../state/sound/sound";

export interface MatrixBackgroundMusicGate {
    sound: SoundPreference;
    hidden: boolean;
    silenced: boolean;
}

/**
 * The Matrix Background Music plays on every page: whenever the Sound Preference is on, the tab is visible and nothing
 * has asked for silence. Nothing about the rain is part of it.
 */
export const shouldPlayMatrixBackgroundMusic = ({ sound, hidden, silenced }: MatrixBackgroundMusicGate): boolean =>
    sound === "on" && !hidden && !silenced;
