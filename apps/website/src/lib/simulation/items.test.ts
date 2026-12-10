import { describe, it, expect } from "vitest";
import { finalFantasyGamesOf, gameByPath, itemsOf, shortFactsOf, statusRowsOf } from "./items";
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

    describe("shortFactsOf", () => {
        it("is the developer, the genre and the release year, in that order", () => {
            expect(shortFactsOf(aGame())).toBe("SquareSoft · RPG · 1997");
        });

        it("leaves out a missing fact together with its separator", () => {
            expect(shortFactsOf(aGame({ developer: "" }))).toBe("RPG · 1997");
            expect(shortFactsOf(aGame({ genre: "" }))).toBe("SquareSoft · 1997");
            expect(shortFactsOf(aGame({ releaseYear: "" }))).toBe("SquareSoft · RPG");
        });

        it("treats a fact of only spaces as missing", () => {
            expect(shortFactsOf(aGame({ developer: "  ", genre: " RPG " }))).toBe("RPG · 1997");
        });

        it("is empty when every fact is missing", () => {
            expect(shortFactsOf(aGame({ developer: "", genre: "", releaseYear: "" }))).toBe("");
        });

        it("never starts or ends with a separator, nor doubles one, whichever facts are missing", () => {
            const present = ["SquareSoft", ""];

            for (const developer of present) {
                for (const genre of ["RPG", ""]) {
                    for (const releaseYear of ["1997", ""]) {
                        const facts = shortFactsOf(aGame({ developer, genre, releaseYear }));

                        expect(facts.startsWith(" ·")).toBe(false);
                        expect(facts.endsWith("· ")).toBe(false);
                        expect(facts).not.toContain("· ·");
                        expect(facts.trim()).toBe(facts);
                    }
                }
            }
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
