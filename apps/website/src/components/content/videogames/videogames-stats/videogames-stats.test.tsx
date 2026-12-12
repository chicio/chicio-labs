import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideogamesStats } from "./videogames-stats";

const content = vi.hoisted(() => ({
    consoles: [
        { frontmatter: { metadata: { generation: "3rd" } } },
        { frontmatter: { metadata: { generation: "5th" } } },
        { frontmatter: { metadata: { generation: "5th" } } },
    ],
    games: [{}, {}, {}, {}],
}));

vi.mock("@/lib/content/videogames/videogames", () => ({
    consoles: { list: () => content.consoles },
    games: { list: () => content.games },
}));

const statOf = (label: string) => screen.getByText(label).previousElementSibling?.textContent;

describe("VideogamesStats", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 5, 1));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("counts the Consoles, the Games, the distinct generations and the years since 1992 from the content", () => {
        render(<VideogamesStats />);

        expect(statOf("Consoles")).toBe("3");
        expect(statOf("Games")).toBe("4");
        expect(statOf("Generations")).toBe("2");
        expect(statOf("Years")).toBe("34");
    });
});
