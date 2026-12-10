import { PartyMember, SimulationConsole, SimulationData } from "@/types/simulation/simulation";

const percent = (part: number, whole: number): number => {
    if (whole <= 0) {
        return 0;
    }

    return Math.min(100, Math.max(0, Math.round((part / whole) * 100)));
};

/** The leading number of a fact such as "3rd" or "8 bit"; 0 when it has none. */
export const leadingNumberOf = (text: string): number => {
    const parsed = Number.parseInt(text, 10);

    return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * How far a Console is towards its next level: the share of the collecting years it has been owned for.
 * The Console that has been owned the longest has been owned the whole time, so it is at 100.
 */
export const experienceOf = (acquiredYear: number, earliestAcquiredYear: number, currentYear: number): number => {
    const yearsCollecting = currentYear - earliestAcquiredYear;
    const yearsOwned = currentYear - acquiredYear;

    if (yearsCollecting <= 0) {
        return 100;
    }

    return percent(yearsOwned, yearsCollecting);
};

const gamesOn = (data: SimulationData, console: SimulationConsole): number =>
    data.games.filter((game) => game.console === console.name).length;

export const partyMembersOf = (data: SimulationData, now: Date): PartyMember[] => {
    const currentYear = now.getFullYear();
    const earliestAcquiredYear = Math.min(...data.consoles.map((console) => leadingNumberOf(console.acquiredYear)));
    const gameCounts = data.consoles.map((console) => gamesOn(data, console));
    const mostGames = Math.max(0, ...gameCounts);

    return data.consoles.map((console, index) => ({
        name: console.name,
        path: console.path,
        image: console.image,
        level: leadingNumberOf(console.generation),
        hp: gameCounts[index],
        mp: leadingNumberOf(console.bits),
        experience: experienceOf(leadingNumberOf(console.acquiredYear), earliestAcquiredYear, currentYear),
        limit: percent(gameCounts[index], mostGames),
    }));
};
