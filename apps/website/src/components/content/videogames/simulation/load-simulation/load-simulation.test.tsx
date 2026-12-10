import { ComponentType, Suspense, lazy } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { writeMotion } from "matrix-design-system";
import type { SimulationHostProps } from "./simulation-host";
import { LoadSimulation } from "./load-simulation";

vi.mock("next/dynamic", () => ({
    default: (loader: () => Promise<ComponentType<SimulationHostProps>>) => {
        const Lazy = lazy(() => loader().then((component) => ({ default: component })));

        return (props: SimulationHostProps) => (
            <Suspense fallback={null}>
                <Lazy {...props} />
            </Suspense>
        );
    },
}));

vi.mock("./simulation-host", () => ({
    SimulationHost: ({ entry, onClosed }: SimulationHostProps) => (
        <div data-testid="host" data-entry={JSON.stringify(entry)}>
            <button onClick={onClosed}>close</button>
        </div>
    ),
}));

describe("LoadSimulation", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("is a Terminal Chrome button, and loads nothing until it is activated", () => {
        render(<LoadSimulation />);

        expect(screen.getByRole("button", { name: /Load simulation/ })).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByTestId("host")).toBeNull();
    });

    it("is one panel and one button: the prompt and the caption are inside it, and nothing else is a button", () => {
        render(<LoadSimulation />);
        const entry = screen.getByRole("button", { name: /Load simulation/ });

        expect(screen.getAllByRole("button")).toHaveLength(1);
        expect(entry).toHaveTextContent("> load final_fantasy_vii");
        expect(entry).toHaveTextContent("Browse the collection as a Final Fantasy VII menu");
        expect(entry.className).toContain("w-full");
    });

    it("has an accessible name that starts with Load simulation and carries its caption", () => {
        render(<LoadSimulation />);

        expect(screen.getByRole("button")).toHaveAccessibleName(
            "Load simulation: Browse the collection as a Final Fantasy VII menu",
        );
    });

    it("says it sees a Game, not the collection, when it is given a Game", () => {
        render(<LoadSimulation gamePath="/videogames/console/playstation1/game/final-fantasy-7" />);
        const entry = screen.getByRole("button", { name: /^Load simulation/ });

        expect(entry).toHaveTextContent("See this Game in a Final Fantasy VII menu");
        expect(entry).not.toHaveTextContent("Browse the collection");
    });

    it("blinks its cursor, and holds it still once the Motion Preference is off", () => {
        const { unmount } = render(<LoadSimulation />);

        expect(screen.getByRole("button").querySelector(".animate-blink")).not.toBeNull();

        unmount();
        writeMotion("off");
        render(<LoadSimulation />);

        expect(screen.getByRole("button").querySelector(".animate-blink")).toBeNull();
        expect(screen.getByRole("button")).toHaveTextContent("> load final_fantasy_vii_");
    });

    it("follows the Motion Preference while it is shown", () => {
        render(<LoadSimulation />);

        act(() => writeMotion("off"));

        expect(screen.getByRole("button").querySelector(".animate-blink")).toBeNull();
    });

    it("opens the Simulation on the Main menu", async () => {
        const user = userEvent.setup();
        render(<LoadSimulation />);

        await user.click(screen.getByRole("button", { name: /Load simulation/ }));

        expect(await screen.findByTestId("host")).toHaveAttribute("data-entry", JSON.stringify({ kind: "main" }));
        expect(screen.getByRole("button", { name: /Load simulation/ })).toHaveAttribute("aria-expanded", "true");
    });

    it("opens the Simulation on the Status of a Game when given its path", async () => {
        const user = userEvent.setup();
        render(<LoadSimulation gamePath="/videogames/console/playstation1/game/final-fantasy-7" />);

        await user.click(screen.getByRole("button", { name: /Load simulation/ }));

        expect(await screen.findByTestId("host")).toHaveAttribute(
            "data-entry",
            JSON.stringify({ kind: "game", gamePath: "/videogames/console/playstation1/game/final-fantasy-7" }),
        );
    });

    it("unloads the Simulation and puts the focus back on the entry control when it closes", async () => {
        const user = userEvent.setup();
        render(<LoadSimulation />);
        const entry = screen.getByRole("button", { name: /Load simulation/ });

        await user.click(entry);
        await user.click(await screen.findByRole("button", { name: "close" }));

        expect(screen.queryByTestId("host")).toBeNull();
        expect(entry).toHaveFocus();
        expect(entry).toHaveAttribute("aria-expanded", "false");
    });
});
