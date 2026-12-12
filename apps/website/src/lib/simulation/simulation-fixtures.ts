import { GameFormat } from "@/types/content/videogames";
import { SimulationConsole, SimulationData, SimulationGame } from "@/types/simulation/simulation";

export const aConsole = (overrides: Partial<SimulationConsole> = {}): SimulationConsole => ({
    name: "PlayStation 1",
    manufacturer: "Sony",
    path: "/videogames/console/playstation1",
    image: "/media/ps1.jpeg",
    generation: "5th",
    bits: "32 bit",
    releaseYear: "1994",
    acquiredYear: "1997",
    ...overrides,
});

export const aGame = (overrides: Partial<SimulationGame> = {}): SimulationGame => ({
    title: "Final Fantasy VII",
    path: "/videogames/console/playstation1/game/final-fantasy-7",
    image: "/media/ff7.jpg",
    console: "PlayStation 1",
    releaseYear: "1997",
    acquiredYear: "1997",
    developer: "SquareSoft",
    publisher: "SquareSoft",
    genre: "RPG",
    pegiRating: "8",
    region: "PAL",
    formats: [GameFormat.Physical],
    ...overrides,
});

export const aCollection = (): SimulationData => ({
    consoles: [
        aConsole({
            name: "Game Boy",
            path: "/c/gb",
            generation: "4th",
            bits: "8 bit",
            releaseYear: "1989",
            acquiredYear: "1992",
        }),
        aConsole({
            name: "PlayStation 1",
            path: "/c/ps1",
            generation: "5th",
            bits: "32 bit",
            releaseYear: "1994",
            acquiredYear: "1997",
        }),
        aConsole({
            name: "Switch",
            path: "/c/switch",
            generation: "8th",
            bits: "64 bit",
            releaseYear: "2017",
            acquiredYear: "2020",
        }),
    ],
    games: [
        aGame({ title: "Tetris", path: "/g/tetris", console: "Game Boy", releaseYear: "1989" }),
        aGame({ title: "Final Fantasy VII", path: "/g/ff7", console: "PlayStation 1", releaseYear: "1997" }),
        aGame({ title: "Final Fantasy IX", path: "/g/ff9", console: "PlayStation 1", releaseYear: "2000" }),
        aGame({ title: "Gran Turismo", path: "/g/gt", console: "PlayStation 1", releaseYear: "1998" }),
        aGame({ title: "Mario Odyssey", path: "/g/mario", console: "Switch", releaseYear: "2017" }),
        aGame({ title: "Final Fantasy VII Remake", path: "/g/ff7r", console: "Switch", releaseYear: "2020" }),
    ],
});
