import { describe, expect, it } from "vitest";
import {
    entryTerminalKeyEvent,
    entryTerminalStep,
    initialEntryTerminalState,
    type EntryTerminalEvent,
    type EntryTerminalState,
} from "./entry-terminal";

const asking: EntryTerminalState = initialEntryTerminalState;
const askingSound: EntryTerminalState = { stage: "sound", lines: ["start simulation? [Y/n] y"] };
const loading: EntryTerminalState = { stage: "loading", lines: ["start simulation? [Y/n] y", "loading…"] };
const open: EntryTerminalState = { stage: "open", lines: ["start simulation? [Y/n] y", "loading…"] };

const allEvents: EntryTerminalEvent[] = [
    { type: "yes", soundChosen: true },
    { type: "yes", soundChosen: false },
    { type: "no" },
    { type: "escape" },
    { type: "loaded" },
    { type: "failed" },
    { type: "closed" },
];

describe("entry terminal", () => {
    describe("entryTerminalStep", () => {
        it("starts asking whether to start, with nothing printed", () => {
            expect(initialEntryTerminalState).toEqual({ stage: "start", lines: [] });
        });

        describe("yes to starting", () => {
            it("asks the sound question when the Sound Preference is unchosen, writing nothing yet", () => {
                const result = entryTerminalStep(asking, { type: "yes", soundChosen: false });

                expect(result.state).toEqual({ stage: "sound", lines: ["start simulation? [Y/n] y"] });
                expect(result.write).toBeNull();
            });

            it("goes straight to loading when the Sound Preference is already chosen", () => {
                const result = entryTerminalStep(asking, { type: "yes", soundChosen: true });

                expect(result.state).toEqual({ stage: "loading", lines: ["start simulation? [Y/n] y", "loading…"] });
                expect(result.write).toBeNull();
            });
        });

        describe("no to starting", () => {
            it("prints that nothing was loaded and asks again", () => {
                const result = entryTerminalStep(asking, { type: "no" });

                expect(result.state).toEqual({
                    stage: "start",
                    lines: ["start simulation? [Y/n] n", "simulation not loaded."],
                });
                expect(result.write).toBeNull();
            });

            it("keeps what an earlier refusal printed", () => {
                const once = entryTerminalStep(asking, { type: "no" }).state;
                const twice = entryTerminalStep(once, { type: "no" }).state;

                expect(twice.lines).toHaveLength(4);
                expect(twice.lines.slice(0, 2)).toEqual(once.lines);
            });
        });

        describe("the sound question", () => {
            it("writes effects-and-music on yes and moves on to loading", () => {
                const result = entryTerminalStep(askingSound, { type: "yes", soundChosen: false });

                expect(result.write).toBe("effects-and-music");
                expect(result.state).toEqual({
                    stage: "loading",
                    lines: ["start simulation? [Y/n] y", "sound? [Y/n] y", "loading…"],
                });
            });

            it("writes off on no and moves on to loading", () => {
                const result = entryTerminalStep(askingSound, { type: "no" });

                expect(result.write).toBe("off");
                expect(result.state).toEqual({
                    stage: "loading",
                    lines: ["start simulation? [Y/n] y", "sound? [Y/n] n", "loading…"],
                });
            });

            it("goes back to the start question on Esc and writes nothing", () => {
                const result = entryTerminalStep(askingSound, { type: "escape" });

                expect(result.write).toBeNull();
                expect(result.state.stage).toBe("start");
                expect(result.state.lines).toEqual(["start simulation? [Y/n] y", "sound? [Y/n] ^C"]);
            });
        });

        describe("loading", () => {
            it("opens once loaded", () => {
                const result = entryTerminalStep(loading, { type: "loaded" });

                expect(result.state).toEqual({ stage: "open", lines: loading.lines });
                expect(result.write).toBeNull();
            });

            it("prints that it failed and asks the start question again", () => {
                const result = entryTerminalStep(loading, { type: "failed" });

                expect(result.state).toEqual({
                    stage: "start",
                    lines: [...loading.lines, "simulation failed to load."],
                });
                expect(result.write).toBeNull();
            });
        });

        describe("closed", () => {
            it.each([asking, askingSound, loading, open])("returns to the initial state from $stage", (from) => {
                expect(entryTerminalStep(from, { type: "closed" })).toEqual({
                    state: initialEntryTerminalState,
                    write: null,
                });
            });
        });

        describe("events that mean nothing in a stage", () => {
            it.each([
                ["escape", asking, { type: "escape" } as const],
                ["loaded", asking, { type: "loaded" } as const],
                ["failed", asking, { type: "failed" } as const],
                ["loaded", askingSound, { type: "loaded" } as const],
                ["failed", askingSound, { type: "failed" } as const],
                ["yes", loading, { type: "yes", soundChosen: false } as const],
                ["no", loading, { type: "no" } as const],
                ["escape", loading, { type: "escape" } as const],
                ["failed", open, { type: "failed" } as const],
                ["yes", open, { type: "yes", soundChosen: false } as const],
                ["no", open, { type: "no" } as const],
                ["escape", open, { type: "escape" } as const],
                ["loaded", open, { type: "loaded" } as const],
            ])("%s leaves %o as it is", (_name, state, event) => {
                const result = entryTerminalStep(state, event);

                expect(result.state).toBe(state);
                expect(result.write).toBeNull();
            });
        });

        it("writes the Sound Preference only on an answer to the sound question", () => {
            const stages = [asking, askingSound, loading, open];
            const writers = stages.flatMap((state) =>
                allEvents
                    .filter((event) => entryTerminalStep(state, event).write !== null)
                    .map((event) => `${state.stage}:${event.type}`),
            );

            expect(writers).toEqual(["sound:yes", "sound:yes", "sound:no"]);
        });

        it("never mutates the state it is given", () => {
            const before = structuredClone(asking);

            entryTerminalStep(asking, { type: "no" });

            expect(asking).toEqual(before);
        });
    });

    describe("entryTerminalKeyEvent", () => {
        it.each(["y", "Y"])("reads %s as yes, carrying whether the Sound Preference is chosen", (key) => {
            expect(entryTerminalKeyEvent(key, true)).toEqual({ type: "yes", soundChosen: true });
            expect(entryTerminalKeyEvent(key, false)).toEqual({ type: "yes", soundChosen: false });
        });

        it.each(["n", "N"])("reads %s as no", (key) => {
            expect(entryTerminalKeyEvent(key, false)).toEqual({ type: "no" });
        });

        it("reads Escape as escape", () => {
            expect(entryTerminalKeyEvent("Escape", false)).toEqual({ type: "escape" });
        });

        it.each(["Enter", " ", "Tab", "a", "ArrowDown", "yes", ""])("reads %j as nothing", (key) => {
            expect(entryTerminalKeyEvent(key, false)).toBeNull();
        });
    });
});
