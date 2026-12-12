import { describe, it, expect, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerGetVideogameGames } from "./register-get-videogame-games";
import { MCP_SITE_URL } from "@/lib/mcp/config";

type Game = { title: string; console: string; genre: string };
type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>;

const captureHandler = (): Handler => {
    const registerTool = vi.fn();

    registerGetVideogameGames({ registerTool } as unknown as McpServer);

    return registerTool.mock.calls[0][2] as Handler;
};

const run = async (args: Record<string, unknown> = {}): Promise<Game[]> =>
    JSON.parse((await captureHandler()(args)).content[0].text);

describe("get_videogame_games", () => {
    it("returns a Game's metadata and its public url, without its image", async () => {
        const games = await run();

        expect(games.find((game) => game.title === "Final Fantasy VII")).toEqual({
            title: "Final Fantasy VII",
            console: "PlayStation 1",
            developer: "SquareSoft",
            publisher: "SquareSoft",
            genre: "RPG",
            releaseYear: "1997",
            acquiredYear: "1997",
            pegiRating: "8",
            region: "PAL",
            formats: ["Physical"],
            url: `${MCP_SITE_URL}/videogames/console/playstation1/game/final-fantasy-7`,
        });
    });

    it("filters by Console name", async () => {
        const games = await run({ console: "PlayStation 1" });

        expect(games.map((game) => game.title)).toContain("Final Fantasy VII");
        expect(new Set(games.map((game) => game.console))).toEqual(new Set(["PlayStation 1"]));
    });

    it("filters by genre, ignoring case", async () => {
        const games = await run({ genre: "rpg" });

        expect(games.map((game) => game.title)).toContain("Final Fantasy VII");
        expect(new Set(games.map((game) => game.genre))).toEqual(new Set(["RPG"]));
    });

    it("applies both filters together", async () => {
        const games = await run({ console: "PlayStation 5", genre: "RPG" });

        expect(games.map((game) => game.title)).not.toContain("Final Fantasy VII");
        expect(new Set(games.map((game) => `${game.console} ${game.genre}`))).toEqual(new Set(["PlayStation 5 RPG"]));
    });
});
