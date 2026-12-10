export type EntrySoundAnswer = "effects-and-music" | "off";

export type EntryTerminalStage = "start" | "sound" | "loading" | "open";

export interface EntryTerminalState {
    stage: EntryTerminalStage;
    /** What the terminal has printed under its three fixed lines, oldest first. */
    lines: string[];
}

export type EntryTerminalEvent =
    | { type: "yes"; soundChosen: boolean }
    | { type: "no" }
    | { type: "escape" }
    | { type: "loaded" }
    | { type: "failed" }
    | { type: "closed" };

export interface EntryTerminalStep {
    state: EntryTerminalState;
    /** The Sound Preference to write, set only by an answer to the sound question. */
    write: EntrySoundAnswer | null;
}

export const initialEntryTerminalState: EntryTerminalState = { stage: "start", lines: [] };

export const startQuestion = "start simulation? [Y/n]";
export const soundQuestion = "sound? [Y/n]";
export const loadingLine = "loading…";
export const declinedLine = "simulation not loaded.";
export const failedLine = "simulation failed to load.";

const stay = (state: EntryTerminalState): EntryTerminalStep => ({ state, write: null });

const printed = (state: EntryTerminalState, stage: EntryTerminalStage, ...lines: string[]): EntryTerminalStep => ({
    state: { stage, lines: [...state.lines, ...lines] },
    write: null,
});

export const entryTerminalStep = (state: EntryTerminalState, event: EntryTerminalEvent): EntryTerminalStep => {
    switch (event.type) {
        case "yes":
            if (state.stage === "start") {
                return event.soundChosen
                    ? printed(state, "loading", `${startQuestion} y`, loadingLine)
                    : printed(state, "sound", `${startQuestion} y`);
            }

            if (state.stage === "sound") {
                return { ...printed(state, "loading", `${soundQuestion} y`, loadingLine), write: "effects-and-music" };
            }

            return stay(state);
        case "no":
            if (state.stage === "start") {
                return printed(state, "start", `${startQuestion} n`, declinedLine);
            }

            if (state.stage === "sound") {
                return { ...printed(state, "loading", `${soundQuestion} n`, loadingLine), write: "off" };
            }

            return stay(state);
        case "escape":
            return state.stage === "sound" ? printed(state, "start", `${soundQuestion} ^C`) : stay(state);
        case "loaded":
            return state.stage === "loading" ? printed(state, "open") : stay(state);
        case "failed":
            return state.stage === "loading" ? printed(state, "start", failedLine) : stay(state);
        case "closed":
            return { state: initialEntryTerminalState, write: null };
    }
};

/** Y says yes, n says no, Esc backs out; any other key is not an answer (Enter and Space press the focused button). */
export const entryTerminalKeyEvent = (
    key: string,
    soundChosen: boolean,
): Extract<EntryTerminalEvent, { type: "yes" | "no" | "escape" }> | null => {
    if (key === "y" || key === "Y") {
        return { type: "yes", soundChosen };
    }

    if (key === "n" || key === "N") {
        return { type: "no" };
    }

    if (key === "Escape") {
        return { type: "escape" };
    }

    return null;
};
