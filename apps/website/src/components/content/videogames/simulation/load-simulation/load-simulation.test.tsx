import { ComponentType, Suspense, lazy } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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
    it("is a Terminal Chrome button, and loads nothing until it is activated", () => {
        render(<LoadSimulation />);

        expect(screen.getByRole("button", { name: /Load simulation/ })).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByTestId("host")).toBeNull();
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
