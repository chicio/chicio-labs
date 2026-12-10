export type SimulationConsole = {
    name: string;
    path: string;
    image: string;
    generation: string;
    bits: string;
    releaseYear: string;
    acquiredYear: string;
};

export type SimulationGame = {
    title: string;
    path: string;
    image: string;
    console: string;
    releaseYear: string;
    acquiredYear: string;
    developer: string;
    publisher: string;
    genre: string;
    pegiRating: string;
    region: string;
    formats: string[];
};

export type SimulationData = {
    consoles: SimulationConsole[];
    games: SimulationGame[];
};

/** What a Console card says about a Console, every number already read out of the content's text facts. */
export type ConsoleCardFacts = {
    name: string;
    path: string;
    image: string;
    generation: number;
    games: number;
    /** The Console's number of Games as a share of the Console with the most Games, from 0 to 100. */
    gamesPercent: number;
    bits: number;
    since: number;
};

export type StatusRow = {
    label: string;
    value: string;
};

export type WindowColorName = "classic-blue" | "mako" | "crimson" | "amethyst" | "midnight" | "gold";

export type WindowColorCorners = {
    topLeft: string;
    topRight: string;
    bottomLeft: string;
    bottomRight: string;
};

export type WindowColor = {
    name: WindowColorName;
    label: string;
    corners: WindowColorCorners;
};

export type SimulationScreen =
    | { kind: "main" }
    | { kind: "items"; consoleName?: string }
    | { kind: "status"; gamePath: string }
    | { kind: "materia" }
    | { kind: "config" };

export type SimulationEntry = { kind: "main" } | { kind: "game"; gamePath: string };

export type NavigationState = {
    stack: SimulationScreen[];
    leaving: boolean;
};

export type NavigationAction =
    | { type: "choose"; screen: SimulationScreen }
    | { type: "cancel" }
    | { type: "backTo"; depth: number }
    | { type: "leave" };

/** One part of the location bar: the label of a screen of the navigation stack and the depth that returns to it. */
export type LocationPart = {
    label: string;
    depth: number;
};
