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

export const readSound = (): SoundLevel => readStoredSound() ?? "off";

export const hasChosenSound = () => readStoredSound() !== null;

export const nextSoundLevel = (level: SoundLevel): SoundLevel =>
    soundLevels[(soundLevels.indexOf(level) + 1) % soundLevels.length];

export const writeSound = (value: SoundLevel) => {
    localStorage.setItem(`${PREFIX}${key}`, value);

    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(soundChangeEvent));
    }
};
