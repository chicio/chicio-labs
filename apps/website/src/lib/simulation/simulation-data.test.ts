import { describe, it, expect } from "vitest";
import { buildSimulationData } from "./simulation-data";
import { aConsoleContent, aGameContent } from "@/lib/content/videogames/videogames-fixtures";
import { GameFormat } from "@/types/content/videogames";

describe("simulation-data", () => {
    describe("buildSimulationData", () => {
        it("keeps a Console's summary, the path of its page and its image", () => {
            expect(buildSimulationData([aConsoleContent()], []).consoles).toEqual([
                {
                    name: "PlayStation 1",
                    manufacturer: "Sony",
                    generation: "5th",
                    bits: "32 bit",
                    releaseYear: "1994",
                    acquiredYear: "1997",
                    path: "/videogames/console/playstation1",
                    image: "/media/ps1.jpeg",
                },
            ]);
        });

        it("keeps a Game's summary, the path of its page and its cover", () => {
            expect(buildSimulationData([], [aGameContent()]).games).toEqual([
                {
                    title: "Final Fantasy VII",
                    console: "PlayStation 1",
                    releaseYear: "1997",
                    acquiredYear: "1997",
                    developer: "SquareSoft",
                    publisher: "SquareSoft",
                    genre: "RPG",
                    pegiRating: "8",
                    region: "PAL",
                    formats: [GameFormat.Physical],
                    path: "/videogames/console/playstation1/game/final-fantasy-7",
                    image: "/media/ff7.jpg",
                },
            ]);
        });

        it("keeps the order it is given", () => {
            const game = aGameContent();
            const another = { ...game, frontmatter: { ...game.frontmatter, title: "Another" } };

            expect(buildSimulationData([], [game, another]).games.map(({ title }) => title)).toEqual([
                "Final Fantasy VII",
                "Another",
            ]);
        });
    });
});
