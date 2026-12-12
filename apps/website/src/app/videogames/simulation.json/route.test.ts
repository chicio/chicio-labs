import { describe, it, expect } from "vitest";
import { GET, dynamic } from "./route";
import { consoles, games } from "@/lib/content/videogames/videogames";
import { collectionStatsOf } from "@/lib/content/videogames/collection-stats";
import { consoleCardsOf } from "@/lib/simulation/console-cards";
import { SimulationData } from "@/types/simulation/simulation";

const load = async (): Promise<SimulationData> => (await GET()).json();

describe("simulation.json route", () => {
    it("is static", () => {
        expect(dynamic).toBe("force-static");
    });

    it("answers with JSON", async () => {
        expect((await GET()).headers.get("content-type")).toContain("application/json");
    });

    it("lists every Console exactly once", async () => {
        const { consoles: listed } = await load();

        expect(listed.map((console) => console.path).sort()).toEqual(
            consoles
                .list()
                .map((console) => console.slug.formatted)
                .sort(),
        );
        expect(new Set(listed.map((console) => console.path)).size).toBe(listed.length);
    });

    it("lists every Game exactly once", async () => {
        const { games: listed } = await load();

        expect(listed.map((game) => game.path).sort()).toEqual(
            games
                .list()
                .map((game) => game.slug.formatted)
                .sort(),
        );
        expect(new Set(listed.map((game) => game.path)).size).toBe(listed.length);
    });

    it("puts every Game on a Console that is listed", async () => {
        const { consoles: listedConsoles, games: listedGames } = await load();
        const names = new Set(listedConsoles.map((console) => console.name));

        expect(listedGames.filter((game) => !names.has(game.console))).toEqual([]);
    });

    describe("the Console cards it makes", () => {
        it("has a card per Console, with Gen from the 3rd to the 9th generation and Bits, Since and a bar within range", async () => {
            const cards = consoleCardsOf(await load());

            expect(cards.length).toBeGreaterThan(0);

            for (const card of cards) {
                expect(card.generation).toBeGreaterThanOrEqual(3);
                expect(card.generation).toBeLessThanOrEqual(9);
                expect(card.bits).toBeGreaterThan(0);
                expect(card.since).toBeGreaterThanOrEqual(1992);
                expect(card.gamesPercent).toBeGreaterThanOrEqual(0);
                expect(card.gamesPercent).toBeLessThanOrEqual(100);
            }
        });

        it("has a full bar on the Console with the most Games", async () => {
            const cards = consoleCardsOf(await load());

            expect(Math.max(...cards.map((card) => card.gamesPercent))).toBe(100);
        });

        it("has as many Games across the cards as there are Games", async () => {
            const data = await load();
            const total = consoleCardsOf(data).reduce((sum, card) => sum + card.games, 0);

            expect(total).toBe(data.games.length);
        });
    });

    describe("the collection stats it gives", () => {
        it("count the same four numbers as the content does", async () => {
            const data = await load();
            const fromContent = collectionStatsOf(
                consoles.list().map(({ frontmatter }) => frontmatter.metadata!),
                games.list(),
                new Date(2026, 5, 1),
            );

            expect(collectionStatsOf(data.consoles, data.games, new Date(2026, 5, 1))).toEqual(fromContent);
        });

        it("never carry the Games' SEO description, which no screen reads", async () => {
            const data = await load();

            for (const game of data.games) {
                expect(game).not.toHaveProperty("description");
            }
        });
    });
});
