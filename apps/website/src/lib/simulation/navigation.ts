import {
    NavigationAction,
    SimulationCommand,
    NavigationState,
    SimulationEntry,
    SimulationRootScreen,
    SimulationScreen,
    SimulationSection,
} from "@/types/simulation/simulation";

const mainMenu: SimulationRootScreen = { kind: "main" };

/** Opening on a Game lands on its Status, with the Main menu as its parent. */
export const initialNavigationState = (entry: SimulationEntry): NavigationState => ({
    stack: entry.kind === "game" ? [mainMenu, { kind: "status", gamePath: entry.gamePath }] : [mainMenu],
    leaving: false,
});

export const currentScreenOf = (state: NavigationState): SimulationScreen => state.stack[state.stack.length - 1];

/**
 * The menu command a stack belongs to: the Main menu and a Console's Games are Consoles, every Game list of all
 * Items is Items, Materia and Config are themselves, and a Status belongs to the section it was opened from. A Status
 * straight under the Main menu is the one opened from a Game's own page, which counts as Items.
 */
export const sectionOf = (stack: SimulationScreen[]): SimulationSection => {
    const opened = stack[1];

    switch (opened?.kind) {
        case undefined:
        case "main":
            return "consoles";
        case "items":
            return opened.consoleName === undefined ? "items" : "consoles";
        case "materia":
            return "materia";
        case "config":
            return "config";
        case "status":
            return "items";
    }
};

/** The root screen a section's command jumps to: the Main menu for Consoles. */
export const rootScreenOf = (section: SimulationSection): SimulationRootScreen => {
    switch (section) {
        case "consoles":
            return mainMenu;
        case "items":
            return { kind: "items" };
        case "materia":
            return { kind: "materia" };
        case "config":
            return { kind: "config" };
    }
};

const commands: readonly SimulationCommand[] = ["consoles", "items", "materia", "config", "quit"];

/** The menu command a listbox value names, or none for any other value. */
export const commandOf = (value: string | null): SimulationCommand | undefined =>
    commands.find((command) => command === value);

/** What tells one screen from another: its kind and the Console or Game it is about. */
export const screenKeyOf = (screen: SimulationScreen): string => {
    switch (screen.kind) {
        case "items":
            return `items:${screen.consoleName ?? ""}`;
        case "status":
            return `status:${screen.gamePath}`;
        default:
            return screen.kind;
    }
};

/** The Console whose Games, or a Game of them, the stack is showing; none for every other screen. */
export const consoleNameOf = (stack: SimulationScreen[]): string | undefined => {
    const opened = stack[1];

    return opened?.kind === "items" ? opened.consoleName : undefined;
};

const sameStack = (stack: SimulationScreen[], another: SimulationScreen[]): boolean =>
    stack.length === another.length && stack.every((screen, i) => screenKeyOf(screen) === screenKeyOf(another[i]));

/**
 * Choose pushes a screen and Cancel returns to the one chosen from. Back to a depth returns to the screen at that
 * depth of the stack, whatever is above it; to the current depth, or below the Main menu, it changes nothing. Cancel on
 * the Main menu, or Leave from anywhere, marks the Simulation as leaving; once it is leaving nothing moves any more.
 * Jump lands on the root of a section whatever the stack was, with the Main menu below it, and changes nothing when the
 * stack already is that.
 */
export const navigationReducer = (state: NavigationState, action: NavigationAction): NavigationState => {
    if (state.leaving) {
        return state;
    }

    switch (action.type) {
        case "choose":
            return { ...state, stack: [...state.stack, action.screen] };
        case "jump": {
            const stack = action.screen.kind === "main" ? [mainMenu] : [mainMenu, action.screen];

            return sameStack(state.stack, stack) ? state : { ...state, stack };
        }
        case "cancel":
            return state.stack.length > 1 ? { ...state, stack: state.stack.slice(0, -1) } : { ...state, leaving: true };
        case "backTo":
            if (action.depth >= state.stack.length - 1) {
                return state;
            }

            return { ...state, stack: state.stack.slice(0, Math.max(0, action.depth) + 1) };
        case "leave":
            return { ...state, leaving: true };
    }
};
