import { describe, it, expect } from "vitest";
import { consoleCardsOf, leadingNumberOf } from "./console-cards";
import { aCollection, aConsole, aGame } from "./simulation-fixtures";

describe("console-cards", () => {
    describe("leadingNumberOf", () => {
        it("reads the number a generation or bits fact starts with", () => {
            expect(leadingNumberOf("5th")).toBe(5);
            expect(leadingNumberOf("128 bit")).toBe(128);
        });

        it("is 0 when the fact has no number", () => {
            expect(leadingNumberOf("unknown")).toBe(0);
            expect(leadingNumberOf("")).toBe(0);
        });
    });

    describe("consoleCardsOf", () => {
        it("says a Console's generation, number of Games, bits and the year it came in", () => {
            const [gameBoy] = consoleCardsOf(aCollection());

            expect(gameBoy).toEqual({
                name: "Game Boy",
                path: "/c/gb",
                image: "/media/ps1.jpeg",
                generation: 4,
                games: 1,
                gamesPercent: 33,
                hasMostGames: false,
                bits: 8,
                since: 1992,
            });
        });

        it("makes one card per Console, in the order of the Consoles", () => {
            expect(consoleCardsOf(aCollection()).map((card) => card.name)).toEqual([
                "Game Boy",
                "PlayStation 1",
                "Switch",
            ]);
        });

        it("reads Gen and Bits as the leading number of the Console's own facts", () => {
            const cards = consoleCardsOf(aCollection());

            expect(cards.map((card) => card.generation)).toEqual([4, 5, 8]);
            expect(cards.map((card) => card.bits)).toEqual([8, 32, 64]);
            expect(cards.map((card) => card.since)).toEqual([1992, 1997, 2020]);
        });

        it("counts every Game exactly once across the cards", () => {
            const data = aCollection();
            const total = consoleCardsOf(data).reduce((sum, card) => sum + card.games, 0);

            expect(total).toBe(data.games.length);
        });

        it("measures the bar against the Console with the most Games, which is full", () => {
            const cards = consoleCardsOf(aCollection());
            const mostGames = Math.max(...cards.map((card) => card.games));

            expect(cards.map((card) => card.gamesPercent)).toEqual([33, 100, 67]);

            for (const card of cards) {
                expect(card.gamesPercent === 100).toBe(card.games === mostGames);
            }
        });

        it("fills the bar of every Console tied for the most Games", () => {
            const data = {
                consoles: [aConsole({ name: "A" }), aConsole({ name: "B" })],
                games: [aGame({ console: "A" }), aGame({ console: "B" })],
            };

            expect(consoleCardsOf(data).map((card) => card.gamesPercent)).toEqual([100, 100]);
        });

        it("marks the Console with the most Games, every Console tied for it, and no other", () => {
            expect(consoleCardsOf(aCollection()).map((card) => card.hasMostGames)).toEqual([false, true, false]);

            const tied = {
                consoles: [aConsole({ name: "A" }), aConsole({ name: "B" }), aConsole({ name: "C" })],
                games: [
                    aGame({ console: "A" }),
                    aGame({ console: "B" }),
                    aGame({ console: "C" }),
                    aGame({ console: "C" }),
                ],
            };

            expect(consoleCardsOf(tied).map((card) => card.hasMostGames)).toEqual([false, false, true]);
            expect(consoleCardsOf({ ...tied, games: tied.games.slice(0, 2) }).map((card) => card.hasMostGames)).toEqual(
                [true, true, false],
            );
        });

        it("marks no Console when none has a Game", () => {
            expect(
                consoleCardsOf({ consoles: [aConsole({ name: "A" }), aConsole({ name: "B" })], games: [] }).map(
                    (card) => card.hasMostGames,
                ),
            ).toEqual([false, false]);
        });

        it("marks a Console with almost as many Games as the most as not having the most, whatever its bar rounds to", () => {
            const games = Array.from({ length: 250 }, () => aGame({ console: "A" }));
            const data = {
                consoles: [aConsole({ name: "A" }), aConsole({ name: "B" })],
                games: [...games, ...games.slice(0, 249).map(() => aGame({ console: "B" }))],
            };
            const [a, b] = consoleCardsOf(data);

            expect(b.gamesPercent).toBe(100);
            expect([a.hasMostGames, b.hasMostGames]).toEqual([true, false]);
        });

        it("gives a Console with no Games an empty bar, like any other, when there are no Games at all", () => {
            expect(consoleCardsOf({ consoles: [aConsole()], games: [] })[0]).toMatchObject({
                games: 0,
                gamesPercent: 0,
            });
        });

        it("keeps every bar within 0 and 100", () => {
            for (const card of consoleCardsOf(aCollection())) {
                expect(card.gamesPercent).toBeGreaterThanOrEqual(0);
                expect(card.gamesPercent).toBeLessThanOrEqual(100);
            }
        });

        it("is empty for a collection with no Console", () => {
            expect(consoleCardsOf({ consoles: [], games: [aGame()] })).toEqual([]);
        });
    });
});
