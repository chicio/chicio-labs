import { SimulationGame, StatusRow } from "@/types/simulation/simulation";

const finalFantasyPrefix = "Final Fantasy";

const releaseYearOf = (game: SimulationGame): number => {
    const parsed = Number.parseInt(game.releaseYear, 10);

    return Number.isNaN(parsed) ? 0 : parsed;
};

/** The Games of one Console, or all of them, ordered by release year as the site orders them. */
export const itemsOf = (games: SimulationGame[], consoleName?: string): SimulationGame[] =>
    games
        .filter((game) => consoleName === undefined || game.console === consoleName)
        .sort((game, anotherGame) => releaseYearOf(game) - releaseYearOf(anotherGame));

export const finalFantasyGamesOf = (games: SimulationGame[]): SimulationGame[] =>
    itemsOf(games.filter((game) => game.title.startsWith(finalFantasyPrefix)));

export const gameByPath = (games: SimulationGame[], path: string): SimulationGame | undefined =>
    games.find((game) => game.path === path);

export const statusRowsOf = (game: SimulationGame): StatusRow[] => [
    { label: "Developer", value: game.developer },
    { label: "Publisher", value: game.publisher },
    { label: "Genre", value: game.genre },
    { label: "Released", value: game.releaseYear },
    { label: "Acquired", value: game.acquiredYear },
    { label: "Region", value: game.region },
    { label: "PEGI", value: game.pegiRating },
    { label: "Format", value: game.formats.join(", ") },
];

const factSeparator = " · ";

/** The short facts of a Game, "Developer · Genre · Release year": a missing fact is left out with its separator. */
export const shortFactsOf = (game: SimulationGame): string =>
    [game.developer, game.genre, game.releaseYear]
        .map((fact) => fact.trim())
        .filter((fact) => fact !== "")
        .join(factSeparator);
