import { SimulationScreen } from "@/types/simulation/simulation";

/**
 * The title of the location bar: the name of the current screen. It never names a Console or a Game,
 * so it stays one short line on every screen.
 */
export const locationTitleOf = (screen: SimulationScreen): string => {
    switch (screen.kind) {
        case "main":
            return "Videogames";
        case "games":
            return "Games";
        case "status":
            return "Status";
        case "materia":
            return "Materia";
        case "config":
            return "Config";
    }
};
