/**
 * The one level the Matrix Background Music plays at, always: Classic's, the default rain settings (Density 0.95, 10
 * Steps a second), which gave 0.2 + 0.8 * ((1 - 0.95) * 10) / 5 = 0.28 when the music still followed the rain. It
 * sets how often the chirps arrive, how long their packets are, and the room's tone and level.
 */
export const MUSIC_INTENSITY = 0.28;

/** How far to either side the chirps land: the full stereo spread Classic's Columns give at any desktop width. */
export const MUSIC_SPREAD = 0.9;
