import { describe, it, expect, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerGetVideogameConsoles } from "./register-get-videogame-consoles";
import { MCP_SITE_URL } from "@/lib/mcp/config";

type Handler = () => Promise<{ content: { text: string }[] }>;

const captureHandler = (): Handler => {
    const registerTool = vi.fn();

    registerGetVideogameConsoles({ registerTool } as unknown as McpServer);

    return registerTool.mock.calls[0][2] as Handler;
};

const run = async () => JSON.parse((await captureHandler()()).content[0].text);

describe("get_videogame_consoles", () => {
    it("returns a Console's metadata and its public url, without its image", async () => {
        const consoles = await run();

        expect(consoles.find((console: { name: string }) => console.name === "PlayStation 1")).toEqual({
            name: "PlayStation 1",
            manufacturer: "Sony",
            releaseYear: "1994",
            acquiredYear: "1997",
            bits: "32 bit",
            generation: "5th",
            url: `${MCP_SITE_URL}/videogames/console/playstation1`,
        });
    });

    it("returns every Console, sorted by release year", async () => {
        const years = (await run()).map((console: { releaseYear: string }) => Number(console.releaseYear));

        expect(years.length).toBeGreaterThanOrEqual(11);
        expect(years).toEqual([...years].sort((year, another) => year - another));
    });
});
