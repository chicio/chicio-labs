const PREFIX = "fabrizioduroni_";

const key = "rain-sound";

export const rainSoundChangeEvent = "rain-sound-change";

/**
 * The visitor's switch for the Rain Sound. Off until they turn it on, and kept apart from the Matrix Rain settings so
 * it never changes a preset or its highlight.
 */
export const readRainSound = (): boolean => {
    try {
        return localStorage.getItem(`${PREFIX}${key}`) === "on";
    } catch {
        return false;
    }
};

export const writeRainSound = (on: boolean) => {
    localStorage.setItem(`${PREFIX}${key}`, on ? "on" : "off");
    window.dispatchEvent(new Event(rainSoundChangeEvent));
};
