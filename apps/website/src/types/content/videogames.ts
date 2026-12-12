export type ConsoleMetadata = {
    logo: string;
    releaseYear: string;
    acquiredYear: string;
    bits: string;
    generation: string;
    manufacturer: string;
    manufacturerLogo: string;
    name: string;
    sku: string;
};

export enum GameFormat {
    Physical = "Physical",
    Digital = "Digital",
}

export type GameMetadata = {
    releaseYear: string;
    acquiredYear: string;
    console: string;
    developer: string;
    publisher: string;
    genre: string;
    pegiRating: string;
    region: string;
    formats: GameFormat[];
};

export type VideogamesNavigationOrigin = "all-games" | "console";

/** What the collection records about a Console, without its page. */
export type ConsoleSummary = {
    name: string;
    manufacturer: string;
    generation: string;
    bits: string;
    releaseYear: string;
    acquiredYear: string;
};

/** What the collection records about a Game, without its page. */
export type GameSummary = {
    title: string;
    console: string;
    releaseYear: string;
    acquiredYear: string;
    developer: string;
    publisher: string;
    genre: string;
    pegiRating: string;
    region: string;
    formats: GameFormat[];
};
