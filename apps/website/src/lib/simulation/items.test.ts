import { describe, it, expect } from "vitest";
import { finalFantasyGamesOf, gameByPath, gamesCountOf, itemsOf, statusRowsOf } from "./items";
import { aCollection, aGame } from "./simulation-fixtures";

describe("items", () => {
    describe("itemsOf", () => {
        it("returns every Game ordered by release year", () => {
            const years = itemsOf(aCollection().games).map((game) => Number(game.releaseYear));

            expect(years).toEqual([...years].sort((a, b) => a - b));
            expect(years).toHaveLength(6);
        });

        it("returns only the Games of the given Console", () => {
            const items = itemsOf(aCollection().games, "PlayStation 1");

            expect(items.map((game) => game.title)).toEqual(["Final Fantasy VII", "Gran Turismo", "Final Fantasy IX"]);
        });

        it("is empty for a Console with no Games", () => {
            expect(itemsOf(aCollection().games, "Wii")).toEqual([]);
        });

        it("does not reorder the list it is given", () => {
            const games = aCollection().games;
            const titles = games.map((game) => game.title);

            itemsOf(games);

            expect(games.map((game) => game.title)).toEqual(titles);
        });

        it("places a Game with an unreadable year first", () => {
            const games = [aGame({ title: "B", releaseYear: "1990" }), aGame({ title: "A", releaseYear: "n/a" })];

            expect(itemsOf(games).map((game) => game.title)).toEqual(["A", "B"]);
        });
    });

    describe("finalFantasyGamesOf", () => {
        it("returns exactly the titles that start with Final Fantasy, by release year", () => {
            const titles = finalFantasyGamesOf(aCollection().games).map((game) => game.title);

            expect(titles).toEqual(["Final Fantasy VII", "Final Fantasy IX", "Final Fantasy VII Remake"]);
        });

        it("leaves out a title that only contains Final Fantasy", () => {
            const games = [aGame({ title: "The Final Fantasy" }), aGame({ title: "Final Fantasy" })];

            expect(finalFantasyGamesOf(games)).toHaveLength(1);
        });

        it("is case sensitive about the prefix", () => {
            expect(finalFantasyGamesOf([aGame({ title: "final fantasy" })])).toEqual([]);
        });
    });

    describe("gamesCountOf", () => {
        it("is the number of Games", () => {
            expect(gamesCountOf(aCollection().games)).toBe(6);
        });
    });

    describe("gameByPath", () => {
        it("finds the Game at a path", () => {
            expect(gameByPath(aCollection().games, "/g/ff9")?.title).toBe("Final Fantasy IX");
        });

        it("is undefined when no Game has the path", () => {
            expect(gameByPath(aCollection().games, "/g/missing")).toBeUndefined();
        });
    });

    describe("statusRowsOf", () => {
        it("lists the facts in the Status order", () => {
            expect(statusRowsOf(aGame({ formats: ["Physical", "Digital"] }))).toEqual([
                { label: "Developer", value: "SquareSoft" },
                { label: "Publisher", value: "SquareSoft" },
                { label: "Genre", value: "RPG" },
                { label: "Released", value: "1997" },
                { label: "Acquired", value: "1997" },
                { label: "Region", value: "PAL" },
                { label: "PEGI", value: "8" },
                { label: "Format", value: "Physical, Digital" },
            ]);
        });
    });
});
