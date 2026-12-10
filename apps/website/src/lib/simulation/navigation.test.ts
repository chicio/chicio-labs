import { describe, it, expect } from "vitest";
import { currentScreenOf, initialNavigationState, navigationReducer } from "./navigation";
import { NavigationState, SimulationScreen } from "@/types/simulation/simulation";

const screens: SimulationScreen[] = [
    { kind: "items" },
    { kind: "items", consoleName: "PlayStation 1" },
    { kind: "status", gamePath: "/g/ff7" },
    { kind: "materia" },
    { kind: "config" },
];

const choose = (state: NavigationState, screen: SimulationScreen) =>
    navigationReducer(state, { type: "choose", screen });

describe("navigation", () => {
    describe("initialNavigationState", () => {
        it("opens on the Main menu", () => {
            const state = initialNavigationState({ kind: "main" });

            expect(currentScreenOf(state)).toEqual({ kind: "main" });
            expect(state.leaving).toBe(false);
        });

        it("opens on a Game's Status, with the Main menu as its parent", () => {
            const state = initialNavigationState({ kind: "game", gamePath: "/g/ff7" });

            expect(currentScreenOf(state)).toEqual({ kind: "status", gamePath: "/g/ff7" });
            expect(state.stack).toEqual([{ kind: "main" }, { kind: "status", gamePath: "/g/ff7" }]);
        });
    });

    describe("choose", () => {
        it("moves to the chosen screen", () => {
            const state = choose(initialNavigationState({ kind: "main" }), { kind: "config" });

            expect(currentScreenOf(state)).toEqual({ kind: "config" });
        });
    });

    describe("cancel", () => {
        it("returns to the screen chosen from, after any choose", () => {
            for (const from of screens) {
                for (const to of screens) {
                    const opened = choose(initialNavigationState({ kind: "main" }), from);
                    const state = navigationReducer(choose(opened, to), { type: "cancel" });

                    expect(currentScreenOf(state)).toEqual(from);
                    expect(state.leaving).toBe(false);
                }
            }
        });

        it("unwinds a whole path back to the Main menu, then leaves", () => {
            let state = initialNavigationState({ kind: "main" });
            state = choose(state, { kind: "items", consoleName: "Switch" });
            state = choose(state, { kind: "status", gamePath: "/g/mario" });

            for (const expected of ["items", "main"]) {
                state = navigationReducer(state, { type: "cancel" });

                expect(currentScreenOf(state).kind).toBe(expected);
                expect(state.leaving).toBe(false);
            }

            state = navigationReducer(state, { type: "cancel" });

            expect(state.leaving).toBe(true);
        });

        it("means leave on the Main menu", () => {
            const state = navigationReducer(initialNavigationState({ kind: "main" }), { type: "cancel" });

            expect(state.leaving).toBe(true);
            expect(currentScreenOf(state)).toEqual({ kind: "main" });
        });

        it("goes from a Game opened on its Status to the Main menu, then leaves", () => {
            let state = initialNavigationState({ kind: "game", gamePath: "/g/ff7" });

            state = navigationReducer(state, { type: "cancel" });
            expect(currentScreenOf(state)).toEqual({ kind: "main" });
            expect(state.leaving).toBe(false);

            state = navigationReducer(state, { type: "cancel" });
            expect(state.leaving).toBe(true);
        });
    });

    describe("backTo", () => {
        const deepState = () => {
            let state = initialNavigationState({ kind: "main" });
            state = choose(state, { kind: "items", consoleName: "Switch" });
            state = choose(state, { kind: "status", gamePath: "/g/mario" });

            return state;
        };

        it("returns to the screen at the given depth, dropping everything above it", () => {
            const state = navigationReducer(deepState(), { type: "backTo", depth: 1 });

            expect(state.stack).toEqual([{ kind: "main" }, { kind: "items", consoleName: "Switch" }]);
            expect(state.leaving).toBe(false);
        });

        it("returns to the Main menu at depth 0", () => {
            const state = navigationReducer(deepState(), { type: "backTo", depth: 0 });

            expect(state.stack).toEqual([{ kind: "main" }]);
            expect(state.leaving).toBe(false);
        });

        it("leaves exactly depth + 1 screens, for every depth below the current one", () => {
            const deep = deepState();

            for (let depth = 0; depth < deep.stack.length - 1; depth += 1) {
                const state = navigationReducer(deep, { type: "backTo", depth });

                expect(state.stack).toHaveLength(depth + 1);
                expect(state.stack).toEqual(deep.stack.slice(0, depth + 1));
            }
        });

        it("changes nothing at the current depth, or deeper than it", () => {
            const deep = deepState();

            expect(navigationReducer(deep, { type: "backTo", depth: deep.stack.length - 1 })).toBe(deep);
            expect(navigationReducer(deep, { type: "backTo", depth: deep.stack.length + 3 })).toBe(deep);
        });

        it("changes nothing on the Main menu", () => {
            const main = initialNavigationState({ kind: "main" });

            expect(navigationReducer(main, { type: "backTo", depth: 0 })).toBe(main);
        });

        it("never goes above the Main menu, whatever the depth", () => {
            const state = navigationReducer(deepState(), { type: "backTo", depth: -4 });

            expect(state.stack).toEqual([{ kind: "main" }]);
        });

        it("is what Cancel does, to the screen just below: Cancel equals back to length - 2", () => {
            const deep = deepState();

            expect(navigationReducer(deep, { type: "cancel" })).toEqual(
                navigationReducer(deep, { type: "backTo", depth: deep.stack.length - 2 }),
            );
        });
    });

    describe("leave", () => {
        it("marks the Simulation as leaving from any screen", () => {
            const state = navigationReducer(choose(initialNavigationState({ kind: "main" }), { kind: "config" }), {
                type: "leave",
            });

            expect(state.leaving).toBe(true);
        });
    });

    describe("once leaving", () => {
        it("ignores every further action", () => {
            const leaving = navigationReducer(initialNavigationState({ kind: "main" }), { type: "leave" });

            expect(choose(leaving, { kind: "config" })).toBe(leaving);
            expect(navigationReducer(leaving, { type: "cancel" })).toBe(leaving);
            expect(navigationReducer(leaving, { type: "backTo", depth: 0 })).toBe(leaving);
            expect(navigationReducer(leaving, { type: "leave" })).toBe(leaving);
        });
    });

    it("does not modify the state it is given", () => {
        const state = initialNavigationState({ kind: "main" });

        choose(state, { kind: "config" });
        navigationReducer(state, { type: "cancel" });

        expect(state).toEqual({ stack: [{ kind: "main" }], leaving: false });
    });
});
