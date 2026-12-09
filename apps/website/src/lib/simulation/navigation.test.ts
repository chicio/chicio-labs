import { describe, it, expect } from "vitest";
import { currentScreenOf, initialNavigationState, navigationReducer } from "./navigation";
import { NavigationState, SimulationScreen } from "@/types/simulation/simulation";

const screens: SimulationScreen[] = [
    { kind: "consoles" },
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
            state = choose(state, { kind: "consoles" });
            state = choose(state, { kind: "items", consoleName: "Switch" });
            state = choose(state, { kind: "status", gamePath: "/g/mario" });

            for (const expected of ["items", "consoles", "main"]) {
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
