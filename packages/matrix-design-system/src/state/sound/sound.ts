const PREFIX = "fabrizioduroni_";

const key = "sound";

export type SoundPreference = "on" | "off";

export const soundChangeEvent = "sound-change";

const readStoredSound = () => {
    try {
        return localStorage.getItem(`${PREFIX}${key}`);
    } catch {
        return null;
    }
};

let preferenceInMemory: SoundPreference | null = null;

/**
 * The Sound Preference: on until the visitor chooses. Only a stored "off" reads as off; anything else stored (the older
 * "effects" and "effects-and-music" included) reads as on.
 */
export const readSound = (): SoundPreference => {
    const stored = readStoredSound();

    if (stored !== null) {
        return stored === "off" ? "off" : "on";
    }

    return preferenceInMemory ?? "on";
};

export const hasChosenSound = () => readStoredSound() !== null;

export const oppositeSound = (preference: SoundPreference): SoundPreference => (preference === "on" ? "off" : "on");

/**
 * Storage a browser refuses (private modes, blocked cookies) still lets the visitor choose for the visit: the choice is
 * kept in memory when it cannot be stored, so even "off" can be chosen there.
 */
export const writeSound = (value: SoundPreference) => {
    try {
        localStorage.setItem(`${PREFIX}${key}`, value);
        preferenceInMemory = null;
    } catch {
        preferenceInMemory = value;
    }

    window.dispatchEvent(new Event(soundChangeEvent));
};
