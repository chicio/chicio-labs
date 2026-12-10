import { describe, it, expect } from "vitest";
import { experienceOf, leadingNumberOf, partyMembersOf } from "./party";
import { aCollection, aConsole, aGame } from "./simulation-fixtures";

const now = new Date(2026, 5, 1);

describe("party", () => {
    describe("leadingNumberOf", () => {
        it("reads the number a generation or bits fact starts with", () => {
            expect(leadingNumberOf("3rd")).toBe(3);
            expect(leadingNumberOf("128 bit")).toBe(128);
        });

        it("is 0 when the fact has no number", () => {
            expect(leadingNumberOf("unknown")).toBe(0);
            expect(leadingNumberOf("")).toBe(0);
        });
    });

    describe("experienceOf", () => {
        it("is 100 for the Console owned since the earliest year", () => {
            expect(experienceOf(1992, 1992, 2026)).toBe(100);
        });

        it("is the share of the collecting years the Console has been owned", () => {
            expect(experienceOf(2009, 1992, 2026)).toBe(50);
        });

        it("is 0 for a Console acquired this year", () => {
            expect(experienceOf(2026, 1992, 2026)).toBe(0);
        });

        it("stays within 0 and 100 whatever the years", () => {
            for (let acquired = 1980; acquired <= 2040; acquired += 1) {
                const experience = experienceOf(acquired, 1992, 2026);

                expect(experience).toBeGreaterThanOrEqual(0);
                expect(experience).toBeLessThanOrEqual(100);
            }
        });

        it("is 100 when nothing has been collected for any time yet", () => {
            expect(experienceOf(2026, 2026, 2026)).toBe(100);
        });
    });

    describe("partyMembersOf", () => {
        it("maps a Console to a party member", () => {
            const [gameBoy] = partyMembersOf(aCollection(), now);

            expect(gameBoy).toEqual({
                name: "Game Boy",
                path: "/c/gb",
                image: "/media/ps1.jpeg",
                level: 4,
                hp: 1,
                mp: 8,
                experience: 100,
                limit: 33,
            });
        });

        it("maps every Console of the collection, scoring experience from the earliest acquisition year", () => {
            const image = "/media/ps1.jpeg";

            expect(partyMembersOf(aCollection(), now)).toEqual([
                { name: "Game Boy", path: "/c/gb", image, level: 4, hp: 1, mp: 8, experience: 100, limit: 33 },
                { name: "PlayStation 1", path: "/c/ps1", image, level: 5, hp: 3, mp: 32, experience: 85, limit: 100 },
                { name: "Switch", path: "/c/switch", image, level: 8, hp: 2, mp: 64, experience: 18, limit: 67 },
            ]);
        });

        it("keeps the order of the Consoles", () => {
            expect(partyMembersOf(aCollection(), now).map((member) => member.name)).toEqual([
                "Game Boy",
                "PlayStation 1",
                "Switch",
            ]);
        });

        it("gives the Console with the most Games a full Limit", () => {
            const members = partyMembersOf(aCollection(), now);
            const mostGames = Math.max(...members.map((member) => member.hp));

            for (const member of members) {
                expect(member.limit === 100).toBe(member.hp === mostGames);
            }
        });

        it("gives every Console with the most Games a full Limit", () => {
            const data = {
                consoles: [aConsole({ name: "A" }), aConsole({ name: "B" })],
                games: [aGame({ console: "A" }), aGame({ console: "B" })],
            };

            expect(partyMembersOf(data, now).map((member) => member.limit)).toEqual([100, 100]);
        });

        it("has a Limit of 0 for every Console when there are no Games", () => {
            expect(partyMembersOf({ consoles: [aConsole()], games: [] }, now)[0].limit).toBe(0);
        });

        it("counts every Game exactly once across the party", () => {
            const data = aCollection();
            const totalHp = partyMembersOf(data, now).reduce((total, member) => total + member.hp, 0);

            expect(totalHp).toBe(data.games.length);
        });

        it("keeps experience and Limit within 0 and 100", () => {
            for (const member of partyMembersOf(aCollection(), now)) {
                expect(member.experience).toBeGreaterThanOrEqual(0);
                expect(member.experience).toBeLessThanOrEqual(100);
                expect(member.limit).toBeGreaterThanOrEqual(0);
                expect(member.limit).toBeLessThanOrEqual(100);
            }
        });

        it("takes the current year from the date it is given", () => {
            const data = aCollection();
            const early = partyMembersOf(data, new Date(2000, 0, 1))[1].experience;
            const late = partyMembersOf(data, new Date(2026, 0, 1))[1].experience;

            expect(late).toBeGreaterThan(early);
        });
    });
});
