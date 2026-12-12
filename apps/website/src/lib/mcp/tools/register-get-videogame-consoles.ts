import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { consoles } from "@/lib/content/videogames/videogames";
import { consoleSummaryOf } from "@/lib/content/videogames/videogames-summary";
import { MCP_SITE_URL } from "@/lib/mcp/config";

export const registerGetVideogameConsoles = (server: McpServer): void => {
    server.registerTool(
        "get_videogame_consoles",
        {
            title: "Get Videogame Consoles",
            description:
                "Returns all video game consoles in Fabrizio's collection, sorted by release year. " +
                "Use the console name field as the filter value in get_videogame_games.",
        },
        async () => {
            const result = consoles.list().map((console) => ({
                ...consoleSummaryOf(console),
                url: `${MCP_SITE_URL}${console.slug.formatted}`,
            }));

            return {
                content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
            };
        },
    );
};
