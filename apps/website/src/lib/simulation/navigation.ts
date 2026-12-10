import { NavigationAction, NavigationState, SimulationEntry, SimulationScreen } from "@/types/simulation/simulation";

const mainMenu: SimulationScreen = { kind: "main" };

/** Opening on a Game lands on its Status, with the Main menu as its parent. */
export const initialNavigationState = (entry: SimulationEntry): NavigationState => ({
    stack: entry.kind === "game" ? [mainMenu, { kind: "status", gamePath: entry.gamePath }] : [mainMenu],
    leaving: false,
});

export const currentScreenOf = (state: NavigationState): SimulationScreen => state.stack[state.stack.length - 1];

/**
 * Choose pushes a screen and Cancel returns to the one chosen from. Back to a depth returns to the screen at that
 * depth of the stack, whatever is above it; to the current depth, or below the Main menu, it changes nothing. Cancel on
 * the Main menu, or Leave from anywhere, marks the Simulation as leaving; once it is leaving nothing moves any more.
 */
export const navigationReducer = (state: NavigationState, action: NavigationAction): NavigationState => {
    if (state.leaving) {
        return state;
    }

    switch (action.type) {
        case "choose":
            return { ...state, stack: [...state.stack, action.screen] };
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
