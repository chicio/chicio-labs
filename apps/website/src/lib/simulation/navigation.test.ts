import { describe, it, expect } from "vitest";
import {
    commandOf,
    consoleNameOf,
    currentScreenOf,
    initialNavigationState,
    navigationReducer,
    rootScreenOf,
    screenKeyOf,
    sectionOf,
} from "./navigation";
import {
    NavigationAction,
    NavigationState,
    SimulationRootScreen,
    SimulationScreen,
    SimulationSection,
} from "@/types/simulation/simulation";

const screens: SimulationScreen[] = [
    { kind: "items" },
    { kind: "items", consoleName: "PlayStation 1" },
    { kind: "status", gamePath: "/g/ff7" },
    { kind: "materia" },
    { kind: "config" },
];

const choose = (state: NavigationState, screen: SimulationScreen) =>
    navigationReducer(state, { type: "choose", screen });

const roots: SimulationRootScreen[] = [{ kind: "main" }, { kind: "items" }, { kind: "materia" }, { kind: "config" }];

const jump = (state: NavigationState, screen: SimulationRootScreen) =>
    navigationReducer(state, { type: "jump", screen });

const everyAction = (): NavigationAction[] => [
    ...screens.map((screen): NavigationAction => ({ type: "choose", screen })),
    ...roots.map((screen): NavigationAction => ({ type: "jump", screen })),
    { type: "cancel" },
    { type: "backTo", depth: 0 },
    { type: "backTo", depth: 1 },
];

/** Every state reachable from an opening with up to `steps` actions that does not leave. */
const reachableStates = (entry: Parameters<typeof initialNavigationState>[0], steps: number): NavigationState[] => {
    let frontier = [initialNavigationState(entry)];
    const all = [...frontier];

    for (let step = 0; step < steps; step += 1) {
        frontier = frontier
            .flatMap((state) => everyAction().map((action) => navigationReducer(state, action)))
            .filter((state) => !state.leaving);
        all.push(...frontier);
    }

    return all;
};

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

    describe("jump", () => {
        it("lands on the Main menu alone, from any screen", () => {
            const deep = choose(
                choose(initialNavigationState({ kind: "main" }), { kind: "items", consoleName: "Switch" }),
                { kind: "status", gamePath: "/g/mario" },
            );

            expect(jump(deep, { kind: "main" }).stack).toEqual([{ kind: "main" }]);
        });

        it("lands on the root of a section with only the Main menu below it, whatever the stack was", () => {
            const deep = choose(
                choose(initialNavigationState({ kind: "main" }), { kind: "items", consoleName: "Switch" }),
                { kind: "status", gamePath: "/g/mario" },
            );

            for (const root of roots.filter((screen) => screen.kind !== "main")) {
                expect(jump(deep, root).stack).toEqual([{ kind: "main" }, root]);
            }
        });

        it("replaces a Console's Games with all the Items", () => {
            const games = choose(initialNavigationState({ kind: "main" }), { kind: "items", consoleName: "Switch" });

            expect(jump(games, { kind: "items" }).stack).toEqual([{ kind: "main" }, { kind: "items" }]);
        });

        it("changes nothing when the stack already is that root", () => {
            const items = choose(initialNavigationState({ kind: "main" }), { kind: "items" });
            const main = initialNavigationState({ kind: "main" });

            expect(jump(items, { kind: "items" })).toBe(items);
            expect(jump(main, { kind: "main" })).toBe(main);
        });

        it("never leaves, and is ignored once leaving", () => {
            const leaving = navigationReducer(initialNavigationState({ kind: "main" }), { type: "leave" });

            for (const root of roots) {
                expect(jump(initialNavigationState({ kind: "main" }), root).leaving).toBe(false);
                expect(jump(leaving, root)).toBe(leaving);
            }
        });

        it("keeps Cancel and Back working from where it landed", () => {
            const landed = jump(
                choose(initialNavigationState({ kind: "main" }), { kind: "items", consoleName: "Switch" }),
                { kind: "materia" },
            );

            expect(navigationReducer(landed, { type: "cancel" }).stack).toEqual([{ kind: "main" }]);
            expect(navigationReducer(landed, { type: "backTo", depth: 0 }).stack).toEqual([{ kind: "main" }]);
        });

        it("leaves a stack that starts with the Main menu and has at most two screens, from every reachable one", () => {
            for (const state of reachableStates({ kind: "main" }, 3)) {
                for (const root of roots) {
                    const { stack, leaving } = jump(state, root);

                    expect(leaving).toBe(false);
                    expect(stack[0]).toEqual({ kind: "main" });
                    expect(stack.length).toBeLessThanOrEqual(2);
                    expect(currentScreenOf({ stack, leaving })).toEqual(root);
                }
            }
        });
    });

    describe("sectionOf", () => {
        const stackOf = (...above: SimulationScreen[]): SimulationScreen[] => [{ kind: "main" }, ...above];

        it.each<[string, SimulationScreen[], SimulationSection]>([
            ["the Main menu", stackOf(), "consoles"],
            ["a Console's Games", stackOf({ kind: "items", consoleName: "Switch" }), "consoles"],
            [
                "a Status opened from a Console's Games",
                stackOf({ kind: "items", consoleName: "Switch" }, { kind: "status", gamePath: "/g/mario" }),
                "consoles",
            ],
            ["all the Items", stackOf({ kind: "items" }), "items"],
            [
                "a Status opened from all the Items",
                stackOf({ kind: "items" }, { kind: "status", gamePath: "/g/a" }),
                "items",
            ],
            ["the Status opened from a Game's own page", stackOf({ kind: "status", gamePath: "/g/ff7" }), "items"],
            ["Materia", stackOf({ kind: "materia" }), "materia"],
            [
                "a Status opened from Materia",
                stackOf({ kind: "materia" }, { kind: "status", gamePath: "/g/a" }),
                "materia",
            ],
            ["Config", stackOf({ kind: "config" }), "config"],
        ])("reads %s as %s", (_name, stack, section) => {
            expect(sectionOf(stack)).toBe(section);
        });

        it("gives every reachable stack exactly one section, the one its root screen says", () => {
            for (const entry of [{ kind: "main" }, { kind: "game", gamePath: "/g/ff7" }] as const) {
                for (const state of reachableStates(entry, 3)) {
                    const section = sectionOf(state.stack);
                    const opened = state.stack[1];
                    const expected = {
                        undefined: "consoles",
                        items: opened?.kind === "items" && opened.consoleName ? "consoles" : "items",
                        status: "items",
                        materia: "materia",
                        config: "config",
                        main: "consoles",
                    }[String(opened?.kind)];

                    expect(section).toBe(expected);
                }
            }
        });
    });

    describe("rootScreenOf", () => {
        it("is the screen a section's command jumps to, and the section of that screen is the section", () => {
            for (const section of ["consoles", "items", "materia", "config"] as const) {
                const root = rootScreenOf(section);

                expect(sectionOf(jump(initialNavigationState({ kind: "main" }), root).stack)).toBe(section);
            }
        });

        it("is the Main menu for Consoles and the screen of the same name for the others", () => {
            expect(rootScreenOf("consoles")).toEqual({ kind: "main" });
            expect(rootScreenOf("items")).toEqual({ kind: "items" });
            expect(rootScreenOf("materia")).toEqual({ kind: "materia" });
            expect(rootScreenOf("config")).toEqual({ kind: "config" });
        });
    });

    describe("commandOf", () => {
        it("reads each of the five commands", () => {
            for (const command of ["consoles", "items", "materia", "config", "quit"] as const) {
                expect(commandOf(command)).toBe(command);
            }
        });

        it("reads nothing else", () => {
            expect(commandOf(null)).toBeUndefined();
            expect(commandOf("")).toBeUndefined();
            expect(commandOf("Items")).toBeUndefined();
            expect(commandOf("/g/ff7")).toBeUndefined();
        });
    });

    describe("screenKeyOf", () => {
        it("tells a Console's Games from all the Items, and one Game from another", () => {
            const keys = [
                { kind: "main" },
                { kind: "items" },
                { kind: "items", consoleName: "Switch" },
                { kind: "items", consoleName: "Game Boy" },
                { kind: "status", gamePath: "/g/a" },
                { kind: "status", gamePath: "/g/b" },
                { kind: "materia" },
                { kind: "config" },
            ].map((screen) => screenKeyOf(screen as SimulationScreen));

            expect(new Set(keys).size).toBe(keys.length);
        });
    });

    describe("consoleNameOf", () => {
        it("names the Console of its Games and of a Game opened from them, and no Console otherwise", () => {
            const games: SimulationScreen[] = [{ kind: "main" }, { kind: "items", consoleName: "Switch" }];

            expect(consoleNameOf(games)).toBe("Switch");
            expect(consoleNameOf([...games, { kind: "status", gamePath: "/g/mario" }])).toBe("Switch");
            expect(consoleNameOf([{ kind: "main" }])).toBeUndefined();
            expect(consoleNameOf([{ kind: "main" }, { kind: "items" }])).toBeUndefined();
            expect(consoleNameOf([{ kind: "main" }, { kind: "status", gamePath: "/g/ff7" }])).toBeUndefined();
            expect(consoleNameOf([{ kind: "main" }, { kind: "materia" }])).toBeUndefined();
        });
    });

    it("does not modify the state it is given", () => {
        const state = initialNavigationState({ kind: "main" });

        choose(state, { kind: "config" });
        navigationReducer(state, { type: "cancel" });

        expect(state).toEqual({ stack: [{ kind: "main" }], leaving: false });
    });
});
