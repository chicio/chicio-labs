import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSound, writeMotion, writeSound } from "matrix-design-system";
import { aCollection } from "@/lib/simulation/simulation-fixtures";
import type { ThresholdRun } from "@/components/features/simulation/threshold";
import type { SimulationAssets } from "./load-simulation-assets";
import type { SimulationHostProps } from "./simulation-host";
import { LoadSimulation } from "./load-simulation";

const { loadSimulationAssets, runThreshold } = vi.hoisted(() => ({
    loadSimulationAssets: vi.fn<() => Promise<SimulationAssets>>(),
    runThreshold: vi.fn<(run: ThresholdRun) => Promise<void>>(),
}));

vi.mock("./load-simulation-assets", () => ({ loadSimulationAssets }));
vi.mock("@/components/features/simulation/threshold", () => ({ runThreshold }));

const aHost = ({ entry, data, onClosed }: SimulationHostProps) => (
    <div data-testid="host" data-entry={JSON.stringify(entry)} data-games={data.games.length}>
        <button onClick={onClosed}>close</button>
    </div>
);

const stubOsReducedMotion = () => {
    vi.stubGlobal(
        "matchMedia",
        vi.fn((query: string) => ({
            matches: query === "(prefers-reduced-motion: reduce)",
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    );
};

const loadsTheSimulation = () => {
    loadSimulationAssets.mockResolvedValue({ SimulationHost: aHost, data: aCollection() });
};

const panel = () => screen.getByRole("group", { name: "load videogames simulation" });
const startYes = () => screen.getByRole("button", { name: "Y, start the simulation" });
const startNo = () => screen.getByRole("button", { name: "n, not now" });
const soundYes = () => screen.getByRole("button", { name: "Y, play sound and music" });
const soundNo = () => screen.getByRole("button", { name: "n, stay silent" });

describe("LoadSimulation", () => {
    beforeEach(() => {
        localStorage.clear();
        loadSimulationAssets.mockReset();
        runThreshold.mockReset();
        runThreshold.mockImplementation(async ({ update }) => update());
        loadsTheSimulation();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("the terminal", () => {
        it("shows the command, the caption and the start question, and loads nothing", () => {
            render(<LoadSimulation />);

            expect(panel()).toHaveTextContent("> load videogames simulation");
            expect(panel()).toHaveTextContent("Browse the collection as a Final Fantasy VII menu");
            expect(panel()).toHaveTextContent("start simulation? [Y/n]");
            expect(screen.queryByTestId("host")).toBeNull();
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("is a full-width panel", () => {
            render(<LoadSimulation />);

            expect(panel().className).toContain("w-full");
        });

        it("is a labelled group whose name is its visible command, described by its caption", () => {
            render(<LoadSimulation />);

            expect(panel()).toHaveAccessibleName("load videogames simulation");
            expect(panel()).toHaveAccessibleDescription("Browse the collection as a Final Fantasy VII menu");
        });

        it("has two buttons, named for what they do", () => {
            render(<LoadSimulation />);

            expect(screen.getAllByRole("button")).toHaveLength(2);
            expect(startYes()).toHaveTextContent("[Y]");
            expect(startNo()).toHaveTextContent("[n]");
            expect(startYes()).toHaveAttribute("aria-expanded", "false");
        });

        it("says it sees a Game, not the collection, when it is given a Game", () => {
            render(<LoadSimulation gamePath="/videogames/console/playstation1/game/final-fantasy-7" />);

            expect(panel()).toHaveTextContent("See this Game in a Final Fantasy VII menu");
            expect(panel()).not.toHaveTextContent("Browse the collection");
            expect(panel()).toHaveAccessibleDescription("See this Game in a Final Fantasy VII menu");
        });

        it("blinks its cursor, and holds it still once the Motion Preference is off", () => {
            const { unmount } = render(<LoadSimulation />);

            expect(panel().querySelector(".animate-blink")).not.toBeNull();

            unmount();
            writeMotion("off");
            render(<LoadSimulation />);

            expect(panel().querySelector(".animate-blink")).toBeNull();
            expect(panel()).toHaveTextContent("start simulation? [Y/n]_");
        });

        it("follows the Motion Preference while it is shown", () => {
            render(<LoadSimulation />);

            act(() => writeMotion("off"));

            expect(panel().querySelector(".animate-blink")).toBeNull();
        });

        it("announces what it prints politely", () => {
            render(<LoadSimulation />);

            expect(panel().querySelector("[aria-live]")).toHaveAttribute("aria-live", "polite");
        });
    });

    describe("answering no", () => {
        it("echoes n, says nothing was loaded, and is ready to be asked again, loading nothing", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startNo());

            expect(panel()).toHaveTextContent("start simulation? [Y/n] n");
            expect(panel()).toHaveTextContent("simulation not loaded.");
            expect(startYes()).toBeEnabled();
            expect(startNo()).toBeEnabled();
            expect(loadSimulationAssets).not.toHaveBeenCalled();
            expect(screen.queryByTestId("host")).toBeNull();
        });

        it("leaves the focus where it was when the N key answers, rather than jumping to the start Y", async () => {
            render(<LoadSimulation />);
            startNo().focus();

            fireEvent.keyDown(startNo(), { key: "n" });

            expect(startNo()).toHaveFocus();
        });

        it("answers to the N key", async () => {
            render(<LoadSimulation />);

            fireEvent.keyDown(startYes(), { key: "N" });

            expect(panel()).toHaveTextContent("simulation not loaded.");
        });
    });

    describe("answering yes with the Sound Preference unchosen", () => {
        it("echoes y, asks the sound question and moves the focus to its Y, without writing anything", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());

            expect(panel()).toHaveTextContent("start simulation? [Y/n] y");
            expect(panel()).toHaveTextContent("sound? [Y/n]");
            expect(soundYes()).toHaveFocus();
            expect(startYes()).toBeDisabled();
            expect(readSound()).toBe("off");
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("writes effects-and-music on Y and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.click(soundYes());

            expect(readSound()).toBe("effects-and-music");
            expect(panel()).toHaveTextContent("sound? [Y/n] y");
            expect(panel()).toHaveTextContent("loading…");
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("writes off on n and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.click(soundNo());

            expect(readSound()).toBe("off");
            expect(localStorage.length).toBeGreaterThan(0);
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("goes back to the start question on Esc, writing nothing, with the focus on its Y", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.keyboard("{Escape}");

            expect(localStorage.length).toBe(0);
            expect(screen.queryByRole("button", { name: "Y, play sound and music" })).toBeNull();
            expect(startYes()).toBeEnabled();
            expect(startYes()).toHaveFocus();
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("answers the sound question to the Y and N keys", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.keyboard("y");

            expect(readSound()).toBe("effects-and-music");
        });

        it("answers no to the sound question to the n key", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.keyboard("n");

            expect(readSound()).toBe("off");
            expect(localStorage.length).toBeGreaterThan(0);
        });
    });

    describe("answering yes with the Sound Preference already chosen", () => {
        beforeEach(() => {
            writeSound("effects");
        });

        it("does not ask about sound, leaves the preference as it is and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());

            expect(screen.queryByRole("button", { name: "Y, play sound and music" })).toBeNull();
            expect(readSound()).toBe("effects");
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("answers to the Y key from the panel", async () => {
            render(<LoadSimulation />);

            fireEvent.keyDown(startNo(), { key: "y" });

            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("reports the start question expanded while it loads, and cannot be answered again", async () => {
            let resolve: (assets: SimulationAssets) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((done) => (resolve = done)));
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());

            expect(panel()).toHaveTextContent("loading…");
            expect(startYes()).toHaveAttribute("aria-expanded", "true");
            expect(startYes()).toBeDisabled();

            fireEvent.keyDown(panel(), { key: "y" });
            fireEvent.keyDown(panel(), { key: "n" });

            expect(loadSimulationAssets).toHaveBeenCalledOnce();

            await act(async () => resolve({ SimulationHost: aHost, data: aCollection() }));

            expect(startYes()).toHaveAttribute("aria-expanded", "true");
        });
    });

    describe("keys", () => {
        it.each(["Enter", " ", "a", "Tab", "ArrowDown"])("does nothing on %j", (key) => {
            render(<LoadSimulation />);

            fireEvent.keyDown(panel(), { key });

            expect(panel()).not.toHaveTextContent("simulation not loaded.");
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }])(
            "ignores Y with %o",
            (modifier) => {
                render(<LoadSimulation />);

                fireEvent.keyDown(panel(), { key: "y", ...modifier });

                expect(screen.queryByRole("button", { name: "Y, play sound and music" })).toBeNull();
                expect(panel()).not.toHaveTextContent("start simulation? [Y/n] y");
            },
        );

        it("leaves Escape alone while the start question is being asked", () => {
            render(<LoadSimulation />);

            const notPrevented = fireEvent.keyDown(panel(), { key: "Escape" });

            expect(notPrevented).toBe(true);
        });

        it("takes the keys it uses, so they do not do anything else", () => {
            render(<LoadSimulation />);

            expect(fireEvent.keyDown(panel(), { key: "n" })).toBe(false);
        });

        it("does not listen outside its own panel", () => {
            render(<LoadSimulation />);

            fireEvent.keyDown(document.body, { key: "n" });

            expect(panel()).not.toHaveTextContent("simulation not loaded.");
        });
    });

    describe("opening through the Threshold", () => {
        it("loads first, then runs the Threshold's way in, and mounts the Simulation in its update", async () => {
            let update = () => {};
            runThreshold.mockImplementation(async (run) => {
                update = run.update;
            });
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await vi.waitFor(() => expect(runThreshold).toHaveBeenCalledOnce());

            expect(screen.queryByTestId("host")).toBeNull();

            act(() => update());

            expect(screen.getByTestId("host")).toHaveAttribute("data-entry", JSON.stringify({ kind: "main" }));
            expect(screen.getByTestId("host")).toHaveAttribute("data-games", "6");
        });

        it("tells the Threshold to animate, with the swirl sound, when motion and sound are on", async () => {
            writeSound("effects-and-music");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0]).toMatchObject({
                direction: "in",
                animated: true,
                soundUrl: "/media/audio/final-fantasy-7-battle-swirl.mp3",
            });
        });

        it("tells the Threshold to stay silent when the Sound Preference is off", async () => {
            writeSound("off");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].soundUrl).toBeUndefined();
        });

        it("tells the Threshold not to animate when the Motion Preference is off", async () => {
            writeSound("effects");
            writeMotion("off");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].animated).toBe(false);
        });

        it("tells the Threshold not to animate under the operating system's reduced motion", async () => {
            writeSound("effects");
            stubOsReducedMotion();
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].animated).toBe(false);
        });

        it("tells the Threshold the sound the visitor has just chosen, not the one before", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.click(soundYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].soundUrl).toBe("/media/audio/final-fantasy-7-battle-swirl.mp3");
        });

        it("opens on the Status of a Game when given its path", async () => {
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation gamePath="/videogames/console/playstation1/game/final-fantasy-7" />);

            await user.click(startYes());

            expect(await screen.findByTestId("host")).toHaveAttribute(
                "data-entry",
                JSON.stringify({ kind: "game", gamePath: "/videogames/console/playstation1/game/final-fantasy-7" }),
            );
        });

        it("does not open for a load answered after the panel went away", async () => {
            writeSound("effects");
            let resolve: (assets: SimulationAssets) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((done) => (resolve = done)));
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(startYes());
            unmount();
            await act(async () => resolve({ SimulationHost: aHost, data: aCollection() }));

            expect(runThreshold).not.toHaveBeenCalled();
        });
    });

    describe("when the Simulation cannot be loaded", () => {
        it("prints that it failed, asks the start question again and puts the focus back on its Y", async () => {
            writeSound("effects");
            loadSimulationAssets.mockRejectedValue(new Error("offline"));
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());

            expect(await screen.findByText("simulation failed to load.")).toBeInTheDocument();
            expect(startYes()).toBeEnabled();
            expect(startYes()).toHaveAttribute("aria-expanded", "false");
            expect(startYes()).toHaveFocus();
            expect(runThreshold).not.toHaveBeenCalled();
            expect(screen.queryByTestId("host")).toBeNull();
        });

        it("does not print for a failure that arrives after the panel went away", async () => {
            writeSound("effects");
            let reject: (reason: unknown) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((_done, fail) => (reject = fail)));
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(startYes());
            unmount();

            await expect(act(async () => reject(new Error("late")))).resolves.not.toThrow();
        });
    });

    describe("when the Simulation closes", () => {
        it("unloads it, returns to its three lines and puts the focus back on the start question's Y", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.click(soundYes());
            await user.click(await screen.findByRole("button", { name: "close" }));

            expect(screen.queryByTestId("host")).toBeNull();
            expect(panel()).not.toHaveTextContent("loading…");
            expect(panel()).not.toHaveTextContent("sound?");
            expect(within(panel()).getAllByRole("button")).toHaveLength(2);
            expect(startYes()).toBeEnabled();
            expect(startYes()).toHaveAttribute("aria-expanded", "false");
            expect(startYes()).toHaveFocus();
        });

        it("can be started again", async () => {
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            await user.click(await screen.findByRole("button", { name: "close" }));
            await user.click(startYes());

            expect(await screen.findByTestId("host")).toBeInTheDocument();
            expect(loadSimulationAssets).toHaveBeenCalledTimes(2);
        });
    });

    describe("keys from the Simulation", () => {
        it("do not answer the panel's questions when they bubble out of the open Simulation", async () => {
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(startYes());
            fireEvent.keyDown(await screen.findByTestId("host"), { key: "n" });
            fireEvent.keyDown(screen.getByTestId("host"), { key: "Escape" });

            expect(panel()).not.toHaveTextContent("simulation not loaded.");
            expect(screen.getByTestId("host")).toBeInTheDocument();
        });
    });
});
