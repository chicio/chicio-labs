export type ThresholdSoundAnswer = "effects-and-music" | "off";

export type SoundPromptKeyResult = { answer: ThresholdSoundAnswer } | { abort: true } | null;

/** The Terminal Chrome command that loads a Simulation: its display name as a shell word. */
export const loadCommand = (name: string): string => {
    const word = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    return `load ${word}`;
};

/** Y or Enter says yes, n says no, Esc backs out; any other key is not an answer. */
export const soundPromptKey = (key: string): SoundPromptKeyResult => {
    if (key === "y" || key === "Y" || key === "Enter") {
        return { answer: "effects-and-music" };
    }

    if (key === "n" || key === "N") {
        return { answer: "off" };
    }

    if (key === "Escape") {
        return { abort: true };
    }

    return null;
};
