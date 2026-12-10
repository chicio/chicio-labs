export type SimulationConsole = {
    name: string;
    path: string;
    image: string;
    description: string;
    generation: string;
    bits: string;
    releaseYear: string;
    acquiredYear: string;
};

export type SimulationGame = {
    title: string;
    path: string;
    image: string;
    description: string;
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

/** A Console as a Final Fantasy party member: HP and MP are both current = max. */
export type PartyMember = {
    name: string;
    path: string;
    image: string;
    level: number;
    hp: number;
    mp: number;
    experience: number;
    limit: number;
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
    | { kind: "consoles" }
    | { kind: "items"; consoleName?: string }
    | { kind: "status"; gamePath: string }
    | { kind: "materia" }
    | { kind: "config" };

export type SimulationEntry = { kind: "main" } | { kind: "game"; gamePath: string };

export type NavigationState = {
    stack: SimulationScreen[];
    leaving: boolean;
};

export type NavigationAction = { type: "choose"; screen: SimulationScreen } | { type: "cancel" } | { type: "leave" };
