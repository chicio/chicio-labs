/** The year the collection started: the Years count is the current year minus it. */
export const collectionStartYear = 1992;

export type CollectionStats = {
    consoles: number;
    games: number;
    generations: number;
    years: number;
};

/**
 * The collection's four headline numbers. Pure and free of the filesystem, so the landing page counts them from the
 * content on the server and the Simulation from its JSON on the client, and both always agree.
 */
export const collectionStatsOf = (
    consoles: ReadonlyArray<{ generation: string }>,
    games: ReadonlyArray<unknown>,
    now: Date,
): CollectionStats => ({
    consoles: consoles.length,
    games: games.length,
    generations: new Set(consoles.map((console) => console.generation)).size,
    years: now.getFullYear() - collectionStartYear,
});
