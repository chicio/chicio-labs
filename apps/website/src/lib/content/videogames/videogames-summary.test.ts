import { describe, it, expect } from "vitest";
import { consoleSummaryOf, gameSummaryOf } from "./videogames-summary";
import { aConsoleContent, aGameContent } from "./videogames-fixtures";
import { GameFormat } from "@/types/content/videogames";

describe("videogames-summary", () => {
    describe("consoleSummaryOf", () => {
        it("keeps what the collection records about a Console", () => {
            expect(consoleSummaryOf(aConsoleContent())).toEqual({
                name: "PlayStation 1",
                manufacturer: "Sony",
                generation: "5th",
                bits: "32 bit",
                releaseYear: "1994",
                acquiredYear: "1997",
            });
        });
    });

    describe("gameSummaryOf", () => {
        it("keeps what the collection records about a Game", () => {
            expect(gameSummaryOf(aGameContent())).toEqual({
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
            });
        });
    });
});
