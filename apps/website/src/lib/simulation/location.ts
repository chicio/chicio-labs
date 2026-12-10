import { gameByPath } from "@/lib/simulation/items";
import { LocationPart, SimulationGame, SimulationScreen } from "@/types/simulation/simulation";

export const simulationRootLabel = "Videogames";

const labelOf = (screen: SimulationScreen, games: SimulationGame[]): string => {
    switch (screen.kind) {
        case "main":
            return simulationRootLabel;
        case "items":
            return screen.consoleName ?? "Items";
        case "status":
            return gameByPath(games, screen.gamePath)?.title ?? "Status";
        case "materia":
            return "Materia";
        case "config":
            return "Config";
    }
};

/**
 * The path shown in the location bar: one part per screen of the navigation stack, the Main menu first and the
 * current screen last. Each part carries the depth of the stack that returns to it.
 */
export const locationOf = (stack: SimulationScreen[], games: SimulationGame[]): LocationPart[] =>
    stack.map((screen, depth) => ({ label: labelOf(screen, games), depth }));
