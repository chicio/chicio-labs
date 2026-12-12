import { ConsoleCardFacts, SimulationData } from "@/types/simulation/simulation";

const percent = (part: number, whole: number): number => {
    if (whole <= 0) {
        return 0;
    }

    return Math.min(100, Math.max(0, Math.round((part / whole) * 100)));
};

/** The leading number of a fact such as "5th" or "32 bit"; 0 when it has none. */
export const leadingNumberOf = (text: string): number => {
    const parsed = Number.parseInt(text, 10);

    return Number.isNaN(parsed) ? 0 : parsed;
};

/** One card per Console, in the order of the Consoles: its generation, Games, bits and the year it came in. */
export const consoleCardsOf = (data: SimulationData): ConsoleCardFacts[] => {
    const gameCounts = data.consoles.map(
        (console) => data.games.filter((game) => game.console === console.name).length,
    );
    const mostGames = Math.max(0, ...gameCounts);

    return data.consoles.map((console, index) => ({
        name: console.name,
        path: console.path,
        image: console.image,
        generation: leadingNumberOf(console.generation),
        games: gameCounts[index],
        gamesPercent: percent(gameCounts[index], mostGames),
        hasMostGames: gameCounts[index] > 0 && gameCounts[index] === mostGames,
        bits: leadingNumberOf(console.bits),
        since: leadingNumberOf(console.acquiredYear),
    }));
};
