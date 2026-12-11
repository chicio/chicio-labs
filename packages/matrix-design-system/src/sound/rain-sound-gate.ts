import type { SoundLevel } from "../state/sound/sound";

export interface RainSoundGate {
    switchedOn: boolean;
    /** The visitor pressed Pause on a page that requested the Rain Sound, for the rest of this page view. */
    paused: boolean;
    /** A page asked for the Rain Sound on its own (the 404). */
    requested: boolean;
    /** That request is an explicit Play, so the level does not matter. */
    requestedAtAnyLevel: boolean;
    level: SoundLevel;
    hidden: boolean;
    falling: boolean;
    silenced: boolean;
}

/**
 * The Rain Sound plays only when it is wanted (its switch is on, or a page asked for it), the Sound Preference is
 * effects and music (unless the visitor pressed Play on a page that asked), the tab is visible, some rain is falling
 * and nothing has asked for silence. A Pause pressed on the requesting page beats all of it.
 */
export const shouldPlayRainSound = ({
    switchedOn,
    paused,
    requested,
    requestedAtAnyLevel,
    level,
    hidden,
    falling,
    silenced,
}: RainSoundGate): boolean =>
    !paused &&
    (switchedOn || requested) &&
    (level === "effects-and-music" || requestedAtAnyLevel) &&
    !hidden &&
    falling &&
    !silenced;
