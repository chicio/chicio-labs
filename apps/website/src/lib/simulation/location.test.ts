import { describe, it, expect } from "vitest";
import { locationOf, simulationRootLabel } from "./location";
import { initialNavigationState, navigationReducer } from "./navigation";
import { aCollection } from "./simulation-fixtures";
import { SimulationScreen } from "@/types/simulation/simulation";

const { games } = aCollection();

const screens: SimulationScreen[] = [
    { kind: "items" },
    { kind: "items", consoleName: "PlayStation 1" },
    { kind: "status", gamePath: "/g/ff7" },
    { kind: "materia" },
    { kind: "config" },
];

const labels = (stack: SimulationScreen[]) => locationOf(stack, games).map((part) => part.label);

describe("location", () => {
    describe("locationOf", () => {
        it("is the Videogames root alone on the Main menu", () => {
            expect(labels([{ kind: "main" }])).toEqual(["Videogames"]);
            expect(simulationRootLabel).toBe("Videogames");
        });

        it("names all the Items", () => {
            expect(labels([{ kind: "main" }, { kind: "items" }])).toEqual(["Videogames", "Items"]);
        });

        it("names the Console of a Console's Items, not the word Items", () => {
            expect(labels([{ kind: "main" }, { kind: "items", consoleName: "PlayStation 1" }])).toEqual([
                "Videogames",
                "PlayStation 1",
            ]);
        });

        it("names a Game's Status with the Game's title", () => {
            expect(
                labels([
                    { kind: "main" },
                    { kind: "items", consoleName: "PlayStation 1" },
                    { kind: "status", gamePath: "/g/ff7" },
                ]),
            ).toEqual(["Videogames", "PlayStation 1", "Final Fantasy VII"]);
        });

        it("names Materia and Config", () => {
            expect(labels([{ kind: "main" }, { kind: "materia" }])).toEqual(["Videogames", "Materia"]);
            expect(labels([{ kind: "main" }, { kind: "config" }])).toEqual(["Videogames", "Config"]);
        });

        it("is the Game directly under the root when opened on a Game's Status", () => {
            const state = initialNavigationState({ kind: "game", gamePath: "/g/ff7" });

            expect(labels(state.stack)).toEqual(["Videogames", "Final Fantasy VII"]);
        });

        it("falls back to Status when the Game is not in the collection", () => {
            expect(labels([{ kind: "main" }, { kind: "status", gamePath: "/g/missing" }])).toEqual([
                "Videogames",
                "Status",
            ]);
        });

        it("has one part per screen of the stack, each carrying its own depth", () => {
            for (const screen of screens) {
                const stack: SimulationScreen[] = [{ kind: "main" }, screen, { kind: "status", gamePath: "/g/gt" }];
                const parts = locationOf(stack, games);

                expect(parts).toHaveLength(stack.length);
                expect(parts.map((part) => part.depth)).toEqual([0, 1, 2]);
            }
        });

        it("ends with the current screen, whichever way the stack was built", () => {
            let state = initialNavigationState({ kind: "main" });

            for (const screen of screens) {
                state = navigationReducer(state, { type: "choose", screen });

                const parts = locationOf(state.stack, games);

                expect(parts[parts.length - 1].depth).toBe(state.stack.length - 1);
            }
        });

        it("returns, through a part's depth, to the screen that part names", () => {
            let state = initialNavigationState({ kind: "main" });
            state = navigationReducer(state, { type: "choose", screen: { kind: "items", consoleName: "Switch" } });
            state = navigationReducer(state, { type: "choose", screen: { kind: "status", gamePath: "/g/mario" } });

            for (const part of locationOf(state.stack, games)) {
                const back = navigationReducer(state, { type: "backTo", depth: part.depth });

                expect(locationOf(back.stack, games).pop()?.label).toBe(part.label);
            }
        });
    });
});
