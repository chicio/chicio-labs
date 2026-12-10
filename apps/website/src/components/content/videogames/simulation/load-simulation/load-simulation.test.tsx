import { act, fireEvent, render, screen } from "@testing-library/react";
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

const aHost = ({ entry, data, entered, onClosed }: SimulationHostProps) => (
    <div data-testid="host" data-entry={JSON.stringify(entry)} data-games={data.games.length} data-entered={entered}>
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

const intersectionCallbacks = new Set<(entries: IntersectionObserverEntry[]) => void>();

class RecordingIntersectionObserver {
    private readonly callback: (entries: IntersectionObserverEntry[]) => void;

    constructor(callback: (entries: IntersectionObserverEntry[]) => void) {
        this.callback = callback;
    }

    observe(target: unknown) {
        if (!(target instanceof Element)) {
            throw new TypeError("observe() needs an element");
        }

        intersectionCallbacks.add(this.callback);
    }

    disconnect() {
        intersectionCallbacks.delete(this.callback);
    }
}

const report = (...flags: boolean[]) =>
    act(() => {
        intersectionCallbacks.forEach((callback) =>
            callback(flags.map((isIntersecting) => ({ isIntersecting }) as IntersectionObserverEntry)),
        );
    });

const scrollTo = (isIntersecting: boolean) => report(isIntersecting);

const loadsTheSimulation = () => {
    loadSimulationAssets.mockResolvedValue({ SimulationHost: aHost, data: aCollection() });
};

const entry = () => screen.getByRole("button", { name: /load videogames simulation/ });
const panel = () => screen.getByRole("group", { name: "load videogames simulation" });
const soundYes = () => screen.getByRole("button", { name: "Y, play sound and music" });
const soundNo = () => screen.getByRole("button", { name: "n, stay silent" });
const pressEnterOnThePage = () => fireEvent.keyDown(document.body, { key: "Enter" });

describe("LoadSimulation", () => {
    beforeEach(() => {
        localStorage.clear();
        intersectionCallbacks.clear();
        vi.stubGlobal("IntersectionObserver", RecordingIntersectionObserver);
        loadSimulationAssets.mockReset();
        runThreshold.mockReset();
        runThreshold.mockImplementation(async ({ update }) => update());
        loadsTheSimulation();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        Reflect.deleteProperty(document, "activeElement");
    });

    describe("the terminal, idle", () => {
        it("shows the command and the hint, and loads nothing", () => {
            render(<LoadSimulation />);

            expect(entry()).toHaveTextContent("> load videogames simulation");
            expect(entry()).toHaveTextContent("press enter to continue");
            expect(screen.queryByTestId("host")).toBeNull();
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("is one button for the whole panel, named for its command and described by its hint", () => {
            render(<LoadSimulation />);

            expect(screen.getAllByRole("button")).toHaveLength(1);
            expect(entry()).toHaveAccessibleName("> load videogames simulation");
            expect(entry()).toHaveAccessibleDescription(/press enter to continue/);
            expect(entry().className).toContain("w-full");
            expect(screen.queryByRole("group")).toBeNull();
        });

        it.each([undefined, "/videogames/console/playstation1/game/final-fantasy-7"])(
            "carries no Final Fantasy caption, with the game path %s",
            (gamePath) => {
                render(<LoadSimulation gamePath={gamePath} />);

                expect(document.body).not.toHaveTextContent(/Final Fantasy/);
                expect(entry()).not.toHaveAccessibleDescription(/Final Fantasy/);
            },
        );

        it("holds both wordings in the markup, swapped by a touch-screen media query, so it is the same everywhere", () => {
            render(<LoadSimulation />);

            expect(screen.getByText("press enter to continue")).toHaveClass(
                "[@media(hover:none)_and_(pointer:coarse)]:hidden",
            );
            expect(screen.getByText("tap to continue")).toHaveClass(
                "hidden",
                "[@media(hover:none)_and_(pointer:coarse)]:inline",
            );
        });

        it("keeps the status line's padding as separate classes, with no bottom padding when it prints nothing", () => {
            render(<LoadSimulation />);

            const lineRow = screen.getByText("tap to continue").closest("button")!.nextElementSibling!;

            expect(lineRow).toHaveClass("px-3");
            expect(lineRow).not.toHaveClass("pb-3");
        });

        it("blinks its cursor, and holds it still once the Motion Preference is off", () => {
            const { unmount } = render(<LoadSimulation />);

            expect(entry().querySelector(".animate-blink")).not.toBeNull();

            unmount();
            writeMotion("off");
            render(<LoadSimulation />);

            expect(entry().querySelector(".animate-blink")).toBeNull();
            expect(entry()).toHaveTextContent("_");
        });

        it("follows the Motion Preference while it is shown", () => {
            render(<LoadSimulation />);

            act(() => writeMotion("off"));

            expect(entry().querySelector(".animate-blink")).toBeNull();
        });

        it("keeps a polite live region for what it prints", () => {
            const { container } = render(<LoadSimulation />);

            expect(container.querySelector("[aria-live]")).toHaveAttribute("aria-live", "polite");
        });
    });

    describe("continuing with the Sound Preference unchosen", () => {
        it("asks the sound question and moves the focus to its Y, without writing anything", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(panel()).toHaveTextContent("> load videogames simulation");
            expect(panel()).toHaveTextContent("sound? [Y/n]");
            expect(soundYes()).toHaveFocus();
            expect(readSound()).toBe("effects-and-music");
            expect(localStorage.length).toBe(0);
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("blinks a cursor after the question, and holds it still once the Motion Preference is off", async () => {
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(entry());

            expect(panel().querySelector(".animate-blink")).not.toBeNull();

            unmount();
            writeMotion("off");
            render(<LoadSimulation />);
            await user.click(entry());

            expect(panel().querySelector(".animate-blink")).toBeNull();
            expect(panel()).toHaveTextContent("sound? [Y/n]_");
        });

        it("renders no idle button while asking, and no disabled control", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(screen.queryByRole("button", { name: /load videogames simulation/ })).toBeNull();
            expect(screen.queryByText("press enter to continue")).toBeNull();
            expect(screen.getAllByRole("button")).toHaveLength(2);
            screen.getAllByRole("button").forEach((button) => expect(button).toBeEnabled());
        });

        it("pads the question like the command above it, as separate classes", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            const lineRow = screen.getByText("sound? [Y/n]").closest("[aria-live]")!.parentElement!;

            expect(lineRow).toHaveClass("px-3", "pb-3");
            expect(lineRow.className).not.toContain("px-3pb-3");
        });

        it("announces the question politely", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(screen.getByText("sound? [Y/n]").closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
        });

        it("writes effects-and-music on Y and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(soundYes());

            expect(readSound()).toBe("effects-and-music");
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("writes off on n and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(soundNo());

            expect(readSound()).toBe("off");
            expect(localStorage.length).toBeGreaterThan(0);
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("goes back to idle on Esc, writing nothing, with the focus on its button", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.keyboard("{Escape}");

            expect(localStorage.length).toBe(0);
            expect(screen.queryByRole("button", { name: "Y, play sound and music" })).toBeNull();
            expect(screen.queryByText("sound? [Y/n]")).toBeNull();
            expect(entry()).toHaveFocus();
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("answers to the Y key and to the N key", async () => {
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(entry());
            await user.keyboard("y");

            expect(readSound()).toBe("effects-and-music");

            unmount();
            localStorage.clear();
            render(<LoadSimulation />);
            await user.click(entry());
            await user.keyboard("N");

            expect(readSound()).toBe("off");
            expect(localStorage.length).toBeGreaterThan(0);
        });
    });

    describe("continuing with the Sound Preference already chosen", () => {
        beforeEach(() => {
            writeSound("effects");
        });

        it("does not ask about sound, leaves the preference as it is and loads", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(screen.queryByRole("button", { name: "Y, play sound and music" })).toBeNull();
            expect(readSound()).toBe("effects");
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("shows loading, with no button at all, and cannot be started again", async () => {
            let resolve: (assets: SimulationAssets) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((done) => (resolve = done)));
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(panel()).toHaveTextContent("loading…");
            expect(panel()).not.toHaveTextContent("loading…_");
            expect(panel().querySelector(".animate-blink")).toBeNull();
            expect(screen.queryAllByRole("button")).toHaveLength(0);

            scrollTo(true);
            pressEnterOnThePage();
            fireEvent.keyDown(panel(), { key: "y" });
            fireEvent.keyDown(panel(), { key: "n" });

            expect(loadSimulationAssets).toHaveBeenCalledOnce();

            await act(async () => resolve({ SimulationHost: aHost, data: aCollection() }));
        });
    });

    describe("keys inside the panel", () => {
        it.each(["Enter", " ", "a", "Tab", "ArrowDown"])("does nothing on %j while idle", (key) => {
            const { container } = render(<LoadSimulation />);

            fireEvent.keyDown(container.firstElementChild!.firstElementChild!, { key });

            expect(loadSimulationAssets).not.toHaveBeenCalled();
            expect(screen.getByRole("button", { name: /load videogames simulation/ })).toBeInTheDocument();
        });

        it("does not read Y or N as anything while idle", () => {
            render(<LoadSimulation />);

            expect(fireEvent.keyDown(entry(), { key: "y" })).toBe(true);
            expect(fireEvent.keyDown(entry(), { key: "n" })).toBe(true);
            expect(readSound()).toBe("effects-and-music");
            expect(localStorage.length).toBe(0);
        });

        it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }])(
            "ignores a sound answer pressed with %o",
            async (modifier) => {
                const user = userEvent.setup();
                render(<LoadSimulation />);
                await user.click(entry());

                fireEvent.keyDown(soundYes(), { key: "y", ...modifier });

                expect(localStorage.length).toBe(0);
                expect(loadSimulationAssets).not.toHaveBeenCalled();
            },
        );

        it("takes the keys it uses while asking, so they do not do anything else", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);
            await user.click(entry());

            expect(fireEvent.keyDown(soundYes(), { key: "Tab" })).toBe(true);
            expect(fireEvent.keyDown(soundYes(), { key: "n" })).toBe(false);
        });

        it("does not listen outside its own panel", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);
            await user.click(entry());

            fireEvent.keyDown(document.body, { key: "n" });

            expect(localStorage.length).toBe(0);
            expect(panel()).toHaveTextContent("sound? [Y/n]");
        });
    });

    describe("Enter", () => {
        beforeEach(() => {
            writeSound("effects");
        });

        it("starts from the focused button with a single start, and a click does too", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);
            scrollTo(true);
            entry().focus();

            await user.keyboard("{Enter}");

            expect(await screen.findByTestId("host")).toBeInTheDocument();
            expect(loadSimulationAssets).toHaveBeenCalledOnce();
        });

        it("starts from Space on the focused button", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);
            entry().focus();

            await user.keyboard(" ");

            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("starts without focusing the panel, when it is in view and nothing has the focus", async () => {
            render(<LoadSimulation />);
            scrollTo(true);

            const notPrevented = pressEnterOnThePage();

            expect(notPrevented).toBe(false);
            expect(await screen.findByTestId("host")).toBeInTheDocument();
        });

        it("does not start when the panel has not scrolled into view yet", () => {
            render(<LoadSimulation />);

            pressEnterOnThePage();

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("goes by the latest report when the observer batches several", () => {
            render(<LoadSimulation />);

            report(true, false);
            pressEnterOnThePage();

            expect(loadSimulationAssets).not.toHaveBeenCalled();

            report(false, true);
            pressEnterOnThePage();

            expect(loadSimulationAssets).toHaveBeenCalledOnce();
        });

        it("does not start on an empty report", () => {
            render(<LoadSimulation />);

            report();
            pressEnterOnThePage();

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("observes the panel, and lets go of it when the panel goes away", () => {
            const { unmount } = render(<LoadSimulation />);

            expect(intersectionCallbacks.size).toBe(1);

            unmount();

            expect(intersectionCallbacks.size).toBe(0);
        });

        it("counts the document element as the page too, which is where some browsers put the focus", () => {
            render(<LoadSimulation />);
            scrollTo(true);
            Object.defineProperty(document, "activeElement", {
                get: () => document.documentElement,
                configurable: true,
            });

            pressEnterOnThePage();

            expect(loadSimulationAssets).toHaveBeenCalledOnce();
        });

        it("stops listening once the panel has scrolled out of view", () => {
            render(<LoadSimulation />);
            scrollTo(true);
            scrollTo(false);

            pressEnterOnThePage();

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("does not start when something else has the focus, which keeps its own Enter", () => {
            render(
                <>
                    <a href="#elsewhere">elsewhere</a>
                    <LoadSimulation />
                </>,
            );
            scrollTo(true);
            const link = screen.getByRole("link", { name: "elsewhere" });
            link.focus();

            const notPrevented = fireEvent.keyDown(link, { key: "Enter" });

            expect(notPrevented).toBe(true);
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it.each([
            ["Control", { ctrlKey: true }],
            ["Meta", { metaKey: true }],
            ["Alt", { altKey: true }],
            ["Shift", { shiftKey: true }],
            ["a repeat", { repeat: true }],
            ["an IME composition", { isComposing: true }],
        ])("does not start with %s", (_name, change) => {
            render(<LoadSimulation />);
            scrollTo(true);

            fireEvent.keyDown(document.body, { key: "Enter", ...change });

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("does not start for an Enter someone already handled", () => {
            render(<LoadSimulation />);
            scrollTo(true);
            const handle = (event: Event) => event.preventDefault();
            window.addEventListener("keydown", handle, true);

            pressEnterOnThePage();

            window.removeEventListener("keydown", handle, true);
            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it("does not start from any other key", () => {
            render(<LoadSimulation />);
            scrollTo(true);

            fireEvent.keyDown(document.body, { key: " " });

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });

        it.each([
            ["Y", soundYes, "effects-and-music"],
            ["n", soundNo, "off"],
        ])(
            "leaves the Enter of the focused %s button to the button while the sound is asked",
            async (_name, button, written) => {
                localStorage.clear();
                const user = userEvent.setup();
                render(<LoadSimulation />);
                scrollTo(true);
                await user.click(entry());
                button().focus();

                const notPrevented = fireEvent.keyDown(button(), { key: "Enter" });

                expect(notPrevented).toBe(true);

                await user.keyboard("{Enter}");

                expect(readSound()).toBe(written);
                expect(localStorage.length).toBeGreaterThan(0);
                expect(await screen.findByTestId("host")).toBeInTheDocument();
            },
        );

        it("does not take an Enter on the page while the sound is asked or the Simulation loads", async () => {
            localStorage.clear();
            const user = userEvent.setup();
            render(<LoadSimulation />);
            scrollTo(true);
            await user.click(entry());

            expect(pressEnterOnThePage()).toBe(true);
            expect(localStorage.length).toBe(0);

            await user.click(soundYes());

            expect(pressEnterOnThePage()).toBe(true);
            expect(loadSimulationAssets).toHaveBeenCalledOnce();
        });

        it("stops listening for good once started, so a later Enter does nothing", async () => {
            let resolve: (assets: SimulationAssets) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((done) => (resolve = done)));
            render(<LoadSimulation />);
            scrollTo(true);

            pressEnterOnThePage();
            pressEnterOnThePage();

            expect(loadSimulationAssets).toHaveBeenCalledOnce();

            await act(async () => resolve({ SimulationHost: aHost, data: aCollection() }));
        });

        it("stops listening when the panel goes away", () => {
            const { unmount } = render(<LoadSimulation />);
            scrollTo(true);

            unmount();
            pressEnterOnThePage();

            expect(loadSimulationAssets).not.toHaveBeenCalled();
        });
    });

    describe("opening through the Threshold", () => {
        beforeEach(() => {
            writeSound("effects");
        });

        it("loads first, then runs the Threshold's way in, and mounts the Simulation in its update", async () => {
            let update = () => {};
            runThreshold.mockImplementation(async (run) => {
                update = run.update;
            });
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await vi.waitFor(() => expect(runThreshold).toHaveBeenCalledOnce());

            expect(screen.queryByTestId("host")).toBeNull();

            act(() => update());

            expect(screen.getByTestId("host")).toHaveAttribute("data-entry", JSON.stringify({ kind: "main" }));
            expect(screen.getByTestId("host")).toHaveAttribute("data-games", "6");
        });

        it("tells the Simulation it has entered only once the way in has finished", async () => {
            let finishWayIn = () => {};
            runThreshold.mockImplementation(
                ({ update }) =>
                    new Promise<void>((resolve) => {
                        update();
                        finishWayIn = resolve;
                    }),
            );
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(await screen.findByTestId("host")).toHaveAttribute("data-entered", "false");

            await act(async () => finishWayIn());

            expect(screen.getByTestId("host")).toHaveAttribute("data-entered", "true");
        });

        it("does not carry a way in that finishes after the Simulation closed over to the next one", async () => {
            const finishers: Array<() => void> = [];
            runThreshold.mockImplementation(
                ({ update }) =>
                    new Promise<void>((resolve) => {
                        update();
                        finishers.push(resolve);
                    }),
            );
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(await screen.findByRole("button", { name: "close" }));
            await user.click(entry());
            await screen.findByTestId("host");
            await act(async () => finishers[0]());

            expect(screen.getByTestId("host")).toHaveAttribute("data-entered", "false");

            await act(async () => finishers[1]());

            expect(screen.getByTestId("host")).toHaveAttribute("data-entered", "true");
        });

        describe("the way in handed to the next opening", () => {
            const finishers: Array<() => void> = [];

            beforeEach(() => {
                finishers.length = 0;
                runThreshold.mockImplementation(
                    ({ update }) =>
                        new Promise<void>((resolve) => {
                            update();
                            finishers.push(resolve);
                        }),
                );
            });

            it("starts the next opening not entered, after a way in that had finished before the close", async () => {
                const user = userEvent.setup();
                render(<LoadSimulation />);

                await user.click(entry());
                await screen.findByTestId("host");
                await act(async () => finishers[0]());

                expect(screen.getByTestId("host")).toHaveAttribute("data-entered", "true");

                await user.click(screen.getByRole("button", { name: "close" }));
                await user.click(entry());

                expect(await screen.findByTestId("host")).toHaveAttribute("data-entered", "false");
            });

            it("starts the next opening not entered, when a way in settles between the close and the next start", async () => {
                const user = userEvent.setup();
                render(<LoadSimulation />);

                await user.click(entry());
                await screen.findByTestId("host");
                await user.click(screen.getByRole("button", { name: "close" }));
                await act(async () => finishers[0]());
                await user.click(entry());

                expect(await screen.findByTestId("host")).toHaveAttribute("data-entered", "false");
            });
        });

        it("tells the Threshold to animate, with the swirl sound, when motion and sound are on", async () => {
            writeSound("effects-and-music");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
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

            await user.click(entry());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].soundUrl).toBeUndefined();
        });

        it("tells the Threshold not to animate when the Motion Preference is off", async () => {
            writeMotion("off");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].animated).toBe(false);
        });

        it("tells the Threshold not to animate under the operating system's reduced motion", async () => {
            stubOsReducedMotion();
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].animated).toBe(false);
        });

        it("tells the Threshold the sound the visitor has just chosen, not the one before", async () => {
            localStorage.clear();
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(soundYes());
            await screen.findByTestId("host");

            expect(runThreshold.mock.calls[0][0].soundUrl).toBe("/media/audio/final-fantasy-7-battle-swirl.mp3");
        });

        it("opens on the Status of a Game when given its path", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation gamePath="/videogames/console/playstation1/game/final-fantasy-7" />);

            await user.click(entry());

            expect(await screen.findByTestId("host")).toHaveAttribute(
                "data-entry",
                JSON.stringify({ kind: "game", gamePath: "/videogames/console/playstation1/game/final-fantasy-7" }),
            );
        });

        it("does not open for a load answered after the panel went away", async () => {
            let resolve: (assets: SimulationAssets) => void = () => {};
            loadSimulationAssets.mockReturnValue(new Promise((done) => (resolve = done)));
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(entry());
            unmount();
            await act(async () => resolve({ SimulationHost: aHost, data: aCollection() }));

            expect(runThreshold).not.toHaveBeenCalled();
        });
    });

    describe("when the Simulation cannot be loaded", () => {
        beforeEach(() => {
            writeSound("effects");
            loadSimulationAssets.mockRejectedValue(new Error("offline"));
        });

        it("prints that it failed, goes back to idle and puts the focus back on its button", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            expect(await screen.findByText("simulation failed to load.")).toBeInTheDocument();
            expect(entry()).toHaveTextContent("press enter to continue");
            expect(entry()).toHaveFocus();
            expect(runThreshold).not.toHaveBeenCalled();
            expect(screen.queryByTestId("host")).toBeNull();
        });

        it("pads that line like the command above it, as separate classes", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());

            const lineRow = (await screen.findByText("simulation failed to load.")).parentElement!;

            expect(lineRow).toHaveClass("px-3", "pb-3");
            expect(lineRow.className).not.toContain("px-3pb-3");
        });

        it("keeps that one line until the next start, then replaces it", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await screen.findByText("simulation failed to load.");

            loadSimulationAssets.mockReturnValue(new Promise(() => {}));
            await user.click(entry());

            expect(screen.queryByText("simulation failed to load.")).toBeNull();
            expect(panel()).toHaveTextContent("loading…");
        });

        it("does not print for a failure that arrives after the panel went away", async () => {
            let reject: (reason: unknown) => void = () => {};
            loadSimulationAssets.mockReset();
            loadSimulationAssets.mockReturnValue(new Promise((_done, fail) => (reject = fail)));
            const user = userEvent.setup();
            const { unmount } = render(<LoadSimulation />);

            await user.click(entry());
            unmount();

            await expect(act(async () => reject(new Error("late")))).resolves.not.toThrow();
        });
    });

    describe("when the Simulation closes", () => {
        it("unloads it, is idle again and puts the focus back on its button", async () => {
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(soundYes());
            await user.click(await screen.findByRole("button", { name: "close" }));

            expect(screen.queryByTestId("host")).toBeNull();
            expect(screen.queryByText("loading…")).toBeNull();
            expect(screen.queryByText("sound? [Y/n]")).toBeNull();
            expect(entry()).toHaveTextContent("press enter to continue");
            expect(entry()).toHaveFocus();
        });

        it("can be started again", async () => {
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            await user.click(await screen.findByRole("button", { name: "close" }));
            await user.click(entry());

            expect(await screen.findByTestId("host")).toBeInTheDocument();
            expect(loadSimulationAssets).toHaveBeenCalledTimes(2);
        });
    });

    describe("keys from the Simulation", () => {
        it("do not answer the panel's questions when they bubble out of the open Simulation", async () => {
            writeSound("effects");
            const user = userEvent.setup();
            render(<LoadSimulation />);

            await user.click(entry());
            fireEvent.keyDown(await screen.findByTestId("host"), { key: "n" });
            fireEvent.keyDown(screen.getByTestId("host"), { key: "Escape" });

            expect(screen.getByTestId("host")).toBeInTheDocument();
            expect(readSound()).toBe("effects");
        });
    });
});
