import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMatrixBackgroundMusicSilenced, isMatrixRainPaused, useSoundtrack, writeMotion } from "matrix-design-system";
import { aCollection } from "@/lib/simulation/simulation-fixtures";
import { registerAppRootElement } from "@/lib/terminal/terminal-overlay-dom";
import type { ThresholdRun } from "@/components/features/simulation/threshold";
import type { SimulationScreensProps } from "./simulation-screens";
import { SimulationHost } from "./simulation-host";

const { replace, runThreshold } = vi.hoisted(() => ({
    replace: vi.fn(),
    runThreshold: vi.fn<(run: ThresholdRun) => Promise<void>>(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

vi.mock("matrix-design-system", async (importOriginal) => ({
    ...(await importOriginal<typeof import("matrix-design-system")>()),
    useSoundtrack: vi.fn(),
}));

vi.mock("@/components/features/simulation/threshold", () => ({ runThreshold }));

vi.mock("./simulation-screens", () => ({
    SimulationScreens: (props: SimulationScreensProps) => (
        <div role="dialog" aria-label={props.name} data-closing={props.closing} data-entry={props.entry.kind}>
            <span>{props.data.games.length} games</span>
            <button onClick={() => props.onLeave()}>leave</button>
            <button onClick={() => props.onLeave("/videogames/console/c/game/g")}>leave to a game</button>
        </div>
    ),
}));

const renderHost = (
    entry: { kind: "main" } | { kind: "game"; gamePath: string } = { kind: "main" },
    entered = true,
) => {
    const onClosed = vi.fn();
    const result = render(<SimulationHost entry={entry} data={aCollection()} entered={entered} onClosed={onClosed} />);

    return { onClosed, user: userEvent.setup(), ...result };
};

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

const dialog = () => screen.getByRole("dialog", { name: "Final Fantasy VII" });

const popState = () =>
    act(() => {
        window.dispatchEvent(new PopStateEvent("popstate"));
    });

describe("SimulationHost", () => {
    let pushState: ReturnType<typeof vi.spyOn>;
    let back: ReturnType<typeof vi.spyOn>;
    let appRoot: HTMLDivElement;

    beforeEach(() => {
        localStorage.clear();
        replace.mockReset();
        runThreshold.mockReset();
        runThreshold.mockImplementation(async ({ update }) => update());
        pushState = vi.spyOn(window.history, "pushState");
        back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        appRoot = document.createElement("div");
        document.body.appendChild(appRoot);
        registerAppRootElement(appRoot);
        vi.mocked(useSoundtrack).mockClear();
    });

    afterEach(() => {
        registerAppRootElement(null);
        appRoot.remove();
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("opening", () => {
        it("renders the Simulation open into the body, outside the page, with no Threshold of its own", () => {
            const { container } = renderHost({ kind: "game", gamePath: "/g/ff7" });

            expect(container).toBeEmptyDOMElement();
            expect(dialog()).toHaveAttribute("data-entry", "game");
            expect(dialog()).toHaveTextContent("6 games");
            expect(dialog()).toHaveAttribute("data-closing", "false");
            expect(runThreshold).not.toHaveBeenCalled();
        });

        it("makes the page inert and aria-hidden while open, and restores it on unmount", () => {
            const { unmount } = renderHost();

            expect(appRoot).toHaveAttribute("inert", "");
            expect(appRoot).toHaveAttribute("aria-hidden", "true");

            unmount();

            expect(appRoot).not.toHaveAttribute("inert");
            expect(appRoot).not.toHaveAttribute("aria-hidden");
        });

        it("works on a page that has no app root registered", () => {
            registerAppRootElement(null);

            expect(() => renderHost().unmount()).not.toThrow();
        });

        it("pushes exactly one history entry for the same URL, even when effects run twice", () => {
            render(
                <StrictMode>
                    <SimulationHost entry={{ kind: "main" }} data={aCollection()} entered onClosed={vi.fn()} />
                </StrictMode>,
            );

            expect(pushState).toHaveBeenCalledExactlyOnceWith(null, "", window.location.href);
        });

        it("plays the Prelude at a fifth of full volume once the Threshold's way in has finished", () => {
            renderHost({ kind: "main" }, true);

            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", true, {
                volume: 0.2,
            });
        });

        it("holds the Prelude back while the Threshold's way in is still running, then starts it", () => {
            const { rerender } = renderHost({ kind: "main" }, false);

            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", false, {
                volume: 0.2,
            });

            rerender(<SimulationHost entry={{ kind: "main" }} data={aCollection()} entered onClosed={vi.fn()} />);

            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", true, {
                volume: 0.2,
            });
        });

        it("does not start leaving on its own: nothing runs while no screen has asked to leave", async () => {
            vi.useFakeTimers();
            const { onClosed } = renderHost();

            await act(async () => {
                vi.advanceTimersByTime(5000);
            });

            expect(runThreshold).not.toHaveBeenCalled();
            expect(onClosed).not.toHaveBeenCalled();
            expect(dialog()).toHaveAttribute("data-closing", "false");
        });

        it("pauses the site's own rain while it covers the page, and releases it when it goes away", () => {
            const { unmount } = renderHost();

            expect(isMatrixRainPaused()).toBe(true);

            unmount();

            expect(isMatrixRainPaused()).toBe(false);
        });

        it("silences the Matrix Background Music for as long as it is open, so the Prelude plays alone", () => {
            expect(isMatrixBackgroundMusicSilenced()).toBe(false);

            const { unmount } = renderHost();

            expect(isMatrixBackgroundMusicSilenced()).toBe(true);

            unmount();

            expect(isMatrixBackgroundMusicSilenced()).toBe(false);
        });

        it("silences the music even before the Threshold's way in has finished", () => {
            const { unmount } = renderHost({ kind: "main" }, false);

            expect(isMatrixBackgroundMusicSilenced()).toBe(true);

            unmount();
        });
    });

    describe("leaving", () => {
        it("collapses first, and only then runs the Threshold's way out", async () => {
            vi.useFakeTimers();
            const { onClosed } = renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());

            expect(dialog()).toHaveAttribute("data-closing", "true");
            expect(runThreshold).not.toHaveBeenCalled();

            await act(async () => {
                vi.advanceTimersByTime(239);
            });

            expect(runThreshold).not.toHaveBeenCalled();

            await act(async () => {
                vi.advanceTimersByTime(1);
            });

            expect(runThreshold).toHaveBeenCalledOnce();
            expect(runThreshold.mock.calls[0][0]).toMatchObject({ direction: "out", animated: true });
            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("runs the Threshold without a collapse, and without animation, when the Motion Preference is off", async () => {
            writeMotion("off");
            vi.useFakeTimers();
            renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            await act(async () => {
                vi.advanceTimersByTime(0);
            });

            expect(runThreshold).toHaveBeenCalledOnce();
            expect(runThreshold.mock.calls[0][0]).toMatchObject({ direction: "out", animated: false });
        });

        it("runs the Threshold without a collapse, and without animation, under the operating system's reduced motion", async () => {
            stubOsReducedMotion();
            vi.useFakeTimers();
            renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            await act(async () => {
                vi.advanceTimersByTime(0);
            });

            expect(runThreshold).toHaveBeenCalledOnce();
            expect(runThreshold.mock.calls[0][0]).toMatchObject({ direction: "out", animated: false });
        });

        it("leaves the closing to the Threshold's update: nothing is given back before it runs", async () => {
            let update = () => {};
            runThreshold.mockImplementation(async (run) => {
                update = run.update;
            });
            vi.useFakeTimers();
            const { onClosed } = renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            await act(async () => {
                vi.advanceTimersByTime(240);
            });

            expect(back).not.toHaveBeenCalled();
            expect(onClosed).not.toHaveBeenCalled();

            update();

            expect(back).toHaveBeenCalledOnce();
            expect(replace).not.toHaveBeenCalled();
            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("gives the history entry back, then closes, when the page is left", async () => {
            const { user, onClosed } = renderHost();

            await user.click(screen.getByRole("button", { name: "leave" }));

            await vi.waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
            expect(back).toHaveBeenCalledOnce();
        });

        it("navigates to the chosen Game in place of the history entry instead of going back", async () => {
            const { user, onClosed } = renderHost();

            await user.click(screen.getByRole("button", { name: "leave to a game" }));

            await vi.waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
            expect(replace).toHaveBeenCalledExactlyOnceWith("/videogames/console/c/game/g");
            expect(back).not.toHaveBeenCalled();
        });

        it("goes out through the Threshold on browser Back, without giving the entry back twice", async () => {
            const { onClosed } = renderHost();

            popState();

            expect(dialog()).toHaveAttribute("data-closing", "true");
            await vi.waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
            expect(back).not.toHaveBeenCalled();
            expect(runThreshold).toHaveBeenCalledOnce();
        });

        it("ignores the popstate that its own history.back() causes", async () => {
            const { user, onClosed } = renderHost();

            await user.click(screen.getByRole("button", { name: "leave" }));
            await vi.waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
            popState();

            expect(runThreshold).toHaveBeenCalledOnce();
            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("runs the way out once even when browser Back arrives during the collapse", async () => {
            vi.useFakeTimers();
            renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            popState();
            await act(async () => {
                vi.advanceTimersByTime(1000);
            });

            expect(runThreshold).toHaveBeenCalledOnce();
        });

        it("runs the way out once even when the Motion Preference changes while it waits to start", async () => {
            vi.useFakeTimers();
            let update = () => {};
            runThreshold.mockImplementation(async (run) => {
                update = run.update;
            });
            renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            await act(async () => {
                vi.advanceTimersByTime(240);
            });
            act(() => writeMotion("off"));
            await act(async () => {
                vi.advanceTimersByTime(1000);
            });
            update();

            expect(runThreshold).toHaveBeenCalledOnce();
        });

        it("cancels a collapse in progress when it goes away", () => {
            vi.useFakeTimers();
            const { unmount } = renderHost();

            act(() => screen.getByRole("button", { name: "leave" }).click());
            unmount();

            expect(vi.getTimerCount()).toBe(0);
        });

        it("stops listening to popstate once closed", () => {
            const removeEventListener = vi.spyOn(window, "removeEventListener");
            const { onClosed, unmount } = renderHost();

            unmount();

            expect(removeEventListener).toHaveBeenCalledWith("popstate", expect.any(Function));

            popState();

            expect(onClosed).not.toHaveBeenCalled();
            expect(runThreshold).not.toHaveBeenCalled();
        });
    });
});
