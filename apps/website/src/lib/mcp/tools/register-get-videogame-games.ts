import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import z from "zod";
import { games, getAllGamesForConsole } from "@/lib/content/videogames/videogames";
import { gameSummaryOf } from "@/lib/content/videogames/videogames-summary";
import { MCP_SITE_URL } from "@/lib/mcp/config";

export const registerGetVideogameGames = (server: McpServer): void => {
    server.registerTool(
        "get_videogame_games",
        {
            title: "Get Videogame Games",
            description:
                "Returns games in Fabrizio's collection, sorted by release year. " +
                "Optionally filter by console name (use the name field from get_videogame_consoles) and/or genre.",
            inputSchema: {
                console: z
                    .string()
                    .optional()
                    .describe("Console name to filter by (e.g. 'PlayStation', 'Nintendo Entertainment System')"),
                genre: z.string().optional().describe("Genre to filter by (e.g. 'Action', 'RPG')"),
            },
        },
        async ({ console: consoleName, genre }) => {
            const matchedGames = consoleName ? getAllGamesForConsole(consoleName) : games.list();
            const filtered = genre
                ? matchedGames.filter((g) => g.frontmatter.metadata?.genre?.toLowerCase() === genre.toLowerCase())
                : matchedGames;

            const result = filtered.map((game) => ({
                ...gameSummaryOf(game),
                url: `${MCP_SITE_URL}${game.slug.formatted}`,
            }));

            return {
                content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
            };
        },
    );
};
