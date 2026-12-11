const PREFIX = "fabrizioduroni_";

const key = "sound";

export type SoundLevel = "off" | "effects" | "effects-and-music";

export const soundLevels: readonly SoundLevel[] = ["off", "effects", "effects-and-music"];

export const soundChangeEvent = "sound-change";

const isSoundLevel = (value: string | null): value is SoundLevel =>
    value !== null && (soundLevels as readonly string[]).includes(value);

const readStoredSound = () => {
    try {
        const stored = localStorage.getItem(`${PREFIX}${key}`);

        return isSoundLevel(stored) ? stored : null;
    } catch {
        return null;
    }
};

const defaultSoundLevel: SoundLevel = "effects-and-music";

let levelInMemory: SoundLevel | null = null;

export const readSound = (): SoundLevel => readStoredSound() ?? levelInMemory ?? defaultSoundLevel;

export const hasChosenSound = () => readStoredSound() !== null;

export const nextSoundLevel = (level: SoundLevel): SoundLevel =>
    soundLevels[(soundLevels.indexOf(level) + 1) % soundLevels.length];

/**
 * Storage a browser refuses (private modes, blocked cookies) still lets the visitor choose for the visit: the level is
 * kept in memory when it cannot be stored, so even "off" can be chosen there.
 */
export const writeSound = (value: SoundLevel) => {
    try {
        localStorage.setItem(`${PREFIX}${key}`, value);
        levelInMemory = null;
    } catch {
        levelInMemory = value;
    }

    window.dispatchEvent(new Event(soundChangeEvent));
};
