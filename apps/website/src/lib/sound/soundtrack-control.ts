import type { SoundLevel } from "matrix-design-system";

interface SoundtrackControlInputs {
    online: boolean;
    level: SoundLevel;
    playing: boolean;
    blocked: boolean;
    pressed: boolean;
}

/**
 * Whether the play/pause control is on the page. Never offline (no music to offer). Otherwise it is there when the
 * music is playing (to pause it), when the browser refused to autoplay it, when the Sound Preference is below
 * "effects-and-music" (nothing plays on its own, so a click is the only way), and once the visitor has pressed it
 * (so a paused track can be played again).
 */
export const shouldShowSoundtrackControl = ({
    online,
    level,
    playing,
    blocked,
    pressed,
}: SoundtrackControlInputs): boolean => online && (playing || blocked || pressed || level !== "effects-and-music");
