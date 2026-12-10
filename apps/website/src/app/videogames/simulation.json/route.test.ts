import { describe, it, expect } from "vitest";
import { GET, dynamic } from "./route";
import { consoles, games } from "@/lib/content/videogames/videogames";
import { partyMembersOf } from "@/lib/simulation/party";
import { gamesCountOf } from "@/lib/simulation/items";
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

    describe("the party it makes", () => {
        it("has levels from the 3rd to the 9th generation, and every bar within 0 and 100", async () => {
            const members = partyMembersOf(await load(), new Date());

            expect(members.length).toBeGreaterThan(0);

            for (const member of members) {
                expect(member.level).toBeGreaterThanOrEqual(3);
                expect(member.level).toBeLessThanOrEqual(9);
                expect(member.mp).toBeGreaterThan(0);
                expect(member.experience).toBeGreaterThanOrEqual(0);
                expect(member.experience).toBeLessThanOrEqual(100);
                expect(member.limit).toBeGreaterThanOrEqual(0);
                expect(member.limit).toBeLessThanOrEqual(100);
            }
        });

        it("has a full Limit on the Console with the most Games", async () => {
            const members = partyMembersOf(await load(), new Date());

            expect(Math.max(...members.map((member) => member.limit))).toBe(100);
        });

        it("has as much HP across the party as there are Games", async () => {
            const data = await load();
            const totalHp = partyMembersOf(data, new Date()).reduce((total, member) => total + member.hp, 0);

            expect(totalHp).toBe(gamesCountOf(data.games));
        });
    });
});
