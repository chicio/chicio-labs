export type EntrySoundAnswer = "effects-and-music" | "off";

export type EntryTerminalStage = "idle" | "sound" | "loading" | "open";

export interface EntryTerminalState {
    stage: EntryTerminalStage;
    /** The one status or question line the terminal shows besides its command and its hint, or null for none. */
    line: string | null;
}

export type EntryTerminalEvent =
    | { type: "start"; soundChosen: boolean }
    | { type: "answer"; answer: EntrySoundAnswer }
    | { type: "escape" }
    | { type: "loaded" }
    | { type: "failed" }
    | { type: "closed" };

export interface EntryTerminalStep {
    state: EntryTerminalState;
    /** The Sound Preference to write, set only by an answer to the sound question. */
    write: EntrySoundAnswer | null;
}

export const initialEntryTerminalState: EntryTerminalState = { stage: "idle", line: null };

export const soundQuestion = "sound? [Y/n]";
export const loadingLine = "loading…";
export const failedLine = "simulation failed to load.";

const stay = (state: EntryTerminalState): EntryTerminalStep => ({ state, write: null });

const become = (stage: EntryTerminalStage, line: string | null): EntryTerminalStep => ({
    state: { stage, line },
    write: null,
});

export const entryTerminalStep = (state: EntryTerminalState, event: EntryTerminalEvent): EntryTerminalStep => {
    switch (event.type) {
        case "start":
            if (state.stage !== "idle") {
                return stay(state);
            }

            return event.soundChosen ? become("loading", loadingLine) : become("sound", soundQuestion);
        case "answer":
            return state.stage === "sound"
                ? { state: { stage: "loading", line: loadingLine }, write: event.answer }
                : stay(state);
        case "escape":
            return state.stage === "sound" ? become("idle", null) : stay(state);
        case "loaded":
            return state.stage === "loading" ? become("open", state.line) : stay(state);
        case "failed":
            return state.stage === "loading" ? become("idle", failedLine) : stay(state);
        case "closed":
            return { state: initialEntryTerminalState, write: null };
    }
};

/** Y says yes to the sound question, n says no, Esc backs out; any other key is not an answer. */
export const entryTerminalKeyEvent = (
    key: string,
): Extract<EntryTerminalEvent, { type: "answer" | "escape" }> | null => {
    if (key === "y" || key === "Y") {
        return { type: "answer", answer: "effects-and-music" };
    }

    if (key === "n" || key === "N") {
        return { type: "answer", answer: "off" };
    }

    if (key === "Escape") {
        return { type: "escape" };
    }

    return null;
};

/** Where the focus is, as far as the document-wide Enter shortcut cares. */
export type EntryFocus = "page" | "panel" | "elsewhere";

export interface EntryEnterKey {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    repeat: boolean;
    isComposing: boolean;
    defaultPrevented: boolean;
}

export interface EntryEnterContext {
    focus: EntryFocus;
    /** The panel is waiting for its Enter: it is in the idle stage. */
    idle: boolean;
    /** At least part of the panel is in the viewport. */
    inView: boolean;
}

/**
 * Whether a document-wide Enter starts the Simulation: only a plain, first, finished, unhandled Enter, only while the
 * panel is idle and on screen, and only when nothing else owns the key, so a link, a button or the search box keeps its
 * own Enter. Focus on the page itself (nothing focused) or inside the panel counts as not owned.
 */
export const shouldStartOnEnter = (event: EntryEnterKey, { focus, idle, inView }: EntryEnterContext): boolean =>
    event.key === "Enter" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.shiftKey &&
    !event.repeat &&
    !event.isComposing &&
    !event.defaultPrevented &&
    focus !== "elsewhere" &&
    idle &&
    inView;
