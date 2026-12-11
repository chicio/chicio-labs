/**
 * The two audio files of the Rain Sound, which the package does not ship: the host gives their URLs. Both are optional.
 */
export interface RainSoundFiles {
    /** The room from the film, played endlessly as overlapping slices. */
    room?: string;
    /** The film's opening boom, played once per page load. */
    boom?: string;
}

let files: RainSoundFiles = {};

/**
 * Tells the Rain Sound where its room and its opening boom are, once, from the host's root. A file that is not given,
 * is not found or cannot be decoded is simply left out: the Rain Sound plays without it, down to the code's chirps
 * alone. The files are fetched only once the Rain Sound first starts, after the visitor's first gesture. Returns a
 * function that takes the URLs back.
 */
export const configureRainSoundFiles = (next: RainSoundFiles): (() => void) => {
    const mine = { ...next };

    files = mine;

    return () => {
        if (files === mine) {
            files = {};
        }
    };
};

export const readRainSoundFiles = (): RainSoundFiles => files;
