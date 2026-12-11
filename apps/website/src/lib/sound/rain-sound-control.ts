import type { SoundLevel } from "matrix-design-system";

interface RainSoundControlInputs {
    falling: boolean;
    level: SoundLevel;
    playing: boolean;
    blocked: boolean;
    pressed: boolean;
}

/**
 * Whether the play/pause control is on the 404. Never without falling rain (no Rain Sound to offer, as under reduced
 * motion). Otherwise it is there when the Rain Sound is playing (to pause it), when the browser has not let audio
 * start yet (a cold load with no click), when the Sound Preference is below "effects-and-music" (nothing plays on its
 * own, so a click is the only way), and once the visitor has pressed it (so a paused Rain Sound can play again).
 */
export const shouldShowRainSoundControl = ({
    falling,
    level,
    playing,
    blocked,
    pressed,
}: RainSoundControlInputs): boolean => falling && (playing || blocked || pressed || level !== "effects-and-music");
