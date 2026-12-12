import { describe, expect, it } from "vitest";
import {
    entryTerminalKeyEvent,
    entryTerminalStep,
    initialEntryTerminalState,
    shouldStartOnEnter,
    type EntryEnterContext,
    type EntryEnterKey,
    type EntryTerminalEvent,
    type EntryTerminalState,
} from "./entry-terminal";

const idle: EntryTerminalState = initialEntryTerminalState;
const failed: EntryTerminalState = { stage: "idle", line: "simulation failed to load." };
const askingSound: EntryTerminalState = { stage: "sound", line: "sound? [Y/n]" };
const loading: EntryTerminalState = { stage: "loading", line: "loading…" };
const open: EntryTerminalState = { stage: "open", line: "loading…" };

const allStates = [idle, failed, askingSound, loading, open];

const allEvents: EntryTerminalEvent[] = [
    { type: "start", soundChosen: true },
    { type: "start", soundChosen: false },
    { type: "answer", answer: "effects-and-music" },
    { type: "answer", answer: "off" },
    { type: "escape" },
    { type: "loaded" },
    { type: "failed" },
    { type: "closed" },
];

describe("entry terminal", () => {
    describe("entryTerminalStep", () => {
        it("starts idle, with nothing printed", () => {
            expect(initialEntryTerminalState).toEqual({ stage: "idle", line: null });
        });

        describe("start", () => {
            it("asks the sound question when the Sound Preference is unchosen, writing nothing yet", () => {
                const result = entryTerminalStep(idle, { type: "start", soundChosen: false });

                expect(result.state).toEqual({ stage: "sound", line: "sound? [Y/n]" });
                expect(result.write).toBeNull();
            });

            it("goes straight to loading when the Sound Preference is already chosen", () => {
                const result = entryTerminalStep(idle, { type: "start", soundChosen: true });

                expect(result.state).toEqual({ stage: "loading", line: "loading…" });
                expect(result.write).toBeNull();
            });

            it("replaces the line a failed start left, instead of piling up", () => {
                const result = entryTerminalStep(failed, { type: "start", soundChosen: true });

                expect(result.state).toEqual({ stage: "loading", line: "loading…" });
            });
        });

        describe("the sound question", () => {
            it("writes effects-and-music on a yes answer and moves on to loading", () => {
                const result = entryTerminalStep(askingSound, { type: "answer", answer: "effects-and-music" });

                expect(result.write).toBe("effects-and-music");
                expect(result.state).toEqual({ stage: "loading", line: "loading…" });
            });

            it("writes off on a no answer and moves on to loading", () => {
                const result = entryTerminalStep(askingSound, { type: "answer", answer: "off" });

                expect(result.write).toBe("off");
                expect(result.state).toEqual({ stage: "loading", line: "loading…" });
            });

            it("goes back to idle on Esc, printing nothing and writing nothing", () => {
                const result = entryTerminalStep(askingSound, { type: "escape" });

                expect(result.write).toBeNull();
                expect(result.state).toEqual({ stage: "idle", line: null });
            });
        });

        describe("loading", () => {
            it("opens once loaded", () => {
                const result = entryTerminalStep(loading, { type: "loaded" });

                expect(result.state.stage).toBe("open");
                expect(result.write).toBeNull();
            });

            it("prints that it failed and goes back to idle, so the visitor can try again", () => {
                const result = entryTerminalStep(loading, { type: "failed" });

                expect(result.state).toEqual({ stage: "idle", line: "simulation failed to load." });
                expect(result.write).toBeNull();
            });
        });

        describe("closed", () => {
            it.each(allStates)("returns to the initial state from $stage", (from) => {
                expect(entryTerminalStep(from, { type: "closed" })).toEqual({
                    state: initialEntryTerminalState,
                    write: null,
                });
            });
        });

        describe("events that mean nothing in a stage", () => {
            it.each([
                ["escape", idle, { type: "escape" } as const],
                ["loaded", idle, { type: "loaded" } as const],
                ["failed", idle, { type: "failed" } as const],
                ["answer", idle, { type: "answer", answer: "off" } as const],
                ["start", askingSound, { type: "start", soundChosen: true } as const],
                ["loaded", askingSound, { type: "loaded" } as const],
                ["failed", askingSound, { type: "failed" } as const],
                ["start", loading, { type: "start", soundChosen: false } as const],
                ["answer", loading, { type: "answer", answer: "off" } as const],
                ["escape", loading, { type: "escape" } as const],
                ["failed", open, { type: "failed" } as const],
                ["start", open, { type: "start", soundChosen: false } as const],
                ["answer", open, { type: "answer", answer: "effects-and-music" } as const],
                ["escape", open, { type: "escape" } as const],
                ["loaded", open, { type: "loaded" } as const],
            ])("%s leaves %o as it is", (_name, state, event) => {
                const result = entryTerminalStep(state, event);

                expect(result.state).toBe(state);
                expect(result.write).toBeNull();
            });
        });

        describe("properties", () => {
            it("writes the Sound Preference only on an answer to the sound question", () => {
                const writers = allStates.flatMap((state) =>
                    allEvents
                        .filter((event) => entryTerminalStep(state, event).write !== null)
                        .map((event) => `${state.stage}:${event.type}`),
                );

                expect(writers).toEqual(["sound:answer", "sound:answer"]);
            });

            it("asks the sound question exactly when the Sound Preference is unchosen", () => {
                for (const soundChosen of [true, false]) {
                    const { state } = entryTerminalStep(idle, { type: "start", soundChosen });

                    expect(state.stage === "sound").toBe(!soundChosen);
                }
            });

            it("reaches only five states, each with at most the one line, whatever the events", () => {
                const reachable = new Set<EntryTerminalState>([idle]);
                const frontier = [idle];

                while (frontier.length > 0) {
                    const from = frontier.pop()!;

                    for (const event of allEvents) {
                        const { state } = entryTerminalStep(from, event);

                        if (![...reachable].some((seen) => seen.stage === state.stage && seen.line === state.line)) {
                            reachable.add(state);
                            frontier.push(state);
                        }
                    }
                }

                expect([...reachable].map(({ stage, line }) => `${stage}:${line}`).sort()).toEqual([
                    "idle:null",
                    "idle:simulation failed to load.",
                    "loading:loading…",
                    "open:loading…",
                    "sound:sound? [Y/n]",
                ]);
            });

            it("never mutates the state it is given", () => {
                const before = structuredClone(askingSound);

                entryTerminalStep(askingSound, { type: "answer", answer: "off" });

                expect(askingSound).toEqual(before);
            });
        });
    });

    describe("entryTerminalKeyEvent", () => {
        it.each(["y", "Y"])("reads %s as a yes answer", (key) => {
            expect(entryTerminalKeyEvent(key)).toEqual({ type: "answer", answer: "effects-and-music" });
        });

        it.each(["n", "N"])("reads %s as a no answer", (key) => {
            expect(entryTerminalKeyEvent(key)).toEqual({ type: "answer", answer: "off" });
        });

        it("reads Escape as escape", () => {
            expect(entryTerminalKeyEvent("Escape")).toEqual({ type: "escape" });
        });

        it.each(["Enter", " ", "Tab", "a", "ArrowDown", "yes", ""])("reads %j as nothing", (key) => {
            expect(entryTerminalKeyEvent(key)).toBeNull();
        });
    });

    describe("shouldStartOnEnter", () => {
        const plainEnter: EntryEnterKey = {
            key: "Enter",
            ctrlKey: false,
            metaKey: false,
            altKey: false,
            shiftKey: false,
            repeat: false,
            isComposing: false,
            defaultPrevented: false,
        };
        const waiting: EntryEnterContext = { focus: "page", idle: true, inView: true };

        it.each(["page", "panel"] as const)("starts on a plain Enter with the focus on the %s", (focus) => {
            expect(shouldStartOnEnter(plainEnter, { ...waiting, focus })).toBe(true);
        });

        it("leaves Enter to whatever else has the focus", () => {
            expect(shouldStartOnEnter(plainEnter, { ...waiting, focus: "elsewhere" })).toBe(false);
        });

        it.each([
            ["another key", { key: " " }],
            ["Control", { ctrlKey: true }],
            ["Meta", { metaKey: true }],
            ["Alt", { altKey: true }],
            ["Shift", { shiftKey: true }],
            ["a repeat", { repeat: true }],
            ["an IME composition", { isComposing: true }],
            ["an event someone already handled", { defaultPrevented: true }],
        ] as const)("does not start on %s", (_name, change) => {
            expect(shouldStartOnEnter({ ...plainEnter, ...change }, waiting)).toBe(false);
        });

        it.each([
            ["the panel is not idle", { idle: false }],
            ["the panel is out of view", { inView: false }],
        ] as const)("does not start when %s", (_name, change) => {
            expect(shouldStartOnEnter(plainEnter, { ...waiting, ...change })).toBe(false);
        });
    });
});
