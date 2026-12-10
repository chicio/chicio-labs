import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMatrixRainPaused, readSound, useSoundtrack, writeMotion, writeSound } from "matrix-design-system";
import { aCollection } from "@/lib/simulation/simulation-fixtures";
import { registerAppRootElement } from "@/lib/terminal/terminal-overlay-dom";
import type { ThresholdProps } from "@/components/features/simulation/threshold";
import type { SimulationScreensProps } from "./simulation-screens";
import { SimulationHost } from "./simulation-host";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

vi.mock("matrix-design-system", async (importOriginal) => ({
    ...(await importOriginal<typeof import("matrix-design-system")>()),
    useSoundtrack: vi.fn(),
}));

vi.mock("@/components/features/simulation/threshold", () => ({
    Threshold: (props: ThresholdProps) => (
        <div
            data-testid={`threshold-${props.direction}`}
            data-ask-sound={props.askSound}
            data-sound-on={props.soundOn}
            data-swirl-url={props.swirlSoundUrl}
        >
            <span>{props.name}</span>
            <button onClick={() => props.onSoundAnswer("effects-and-music")}>answer yes</button>
            <button onClick={() => props.onSoundAnswer("off")}>answer no</button>
            <button onClick={props.onComplete}>complete</button>
            <button onClick={props.onAbort}>abort</button>
        </div>
    ),
}));

vi.mock("./simulation-screens", () => ({
    SimulationScreens: (props: SimulationScreensProps) => (
        <div role="dialog" aria-label={props.name} data-closing={props.closing} data-entry={props.entry.kind}>
            <span>{props.data.games.length} games</span>
            <button onClick={() => props.onLeave()}>leave</button>
            <button onClick={() => props.onLeave("/videogames/console/c/game/g")}>leave to a game</button>
        </div>
    ),
}));

const fetchMock = vi.fn();

const respondWithCollection = () =>
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve(aCollection()) });

const renderHost = (entry: { kind: "main" } | { kind: "game"; gamePath: string } = { kind: "main" }) => {
    const onClosed = vi.fn();
    const result = render(<SimulationHost entry={entry} onClosed={onClosed} />);

    return { onClosed, user: userEvent.setup(), ...result };
};

const openScreens = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "complete" }));

    return screen.findByRole("dialog", { name: "Final Fantasy VII" });
};

describe("SimulationHost", () => {
    let pushState: ReturnType<typeof vi.spyOn>;
    let back: ReturnType<typeof vi.spyOn>;
    let appRoot: HTMLDivElement;

    beforeEach(() => {
        localStorage.clear();
        replace.mockReset();
        fetchMock.mockReset();
        respondWithCollection();
        vi.stubGlobal("fetch", fetchMock);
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
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("going in", () => {
        it("renders into the body, outside the page, and loads the Collection once", async () => {
            const { container } = renderHost();

            expect(container).toBeEmptyDOMElement();
            expect(screen.getByTestId("threshold-in")).toHaveTextContent("Final Fantasy VII");
            await waitFor(() => expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/videogames/simulation.json"));
        });

        it("asks about sound only while the visitor has never chosen", () => {
            const { unmount } = renderHost();

            expect(screen.getByTestId("threshold-in")).toHaveAttribute("data-ask-sound", "true");
            unmount();
            writeSound("off");
            renderHost();

            expect(screen.getByTestId("threshold-in")).toHaveAttribute("data-ask-sound", "false");
        });

        it("tells the Threshold whether sound is on, and where the swirl sound is", () => {
            writeSound("effects");
            const { unmount } = renderHost();

            expect(screen.getByTestId("threshold-in")).toHaveAttribute("data-sound-on", "true");
            expect(screen.getByTestId("threshold-in")).toHaveAttribute(
                "data-swirl-url",
                "/media/audio/final-fantasy-7-battle-swirl.mp3",
            );
            unmount();
            writeSound("off");
            renderHost();

            expect(screen.getByTestId("threshold-in")).toHaveAttribute("data-sound-on", "false");
        });

        it("writes the Sound Preference from the answer to the prompt, and follows it", async () => {
            const { user } = renderHost();

            await user.click(screen.getByRole("button", { name: "answer yes" }));

            expect(readSound()).toBe("effects-and-music");
            expect(screen.getByTestId("threshold-in")).toHaveAttribute("data-sound-on", "true");

            await user.click(screen.getByRole("button", { name: "answer no" }));

            expect(readSound()).toBe("off");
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
                    <SimulationHost entry={{ kind: "main" }} onClosed={vi.fn()} />
                </StrictMode>,
            );

            expect(pushState).toHaveBeenCalledExactlyOnceWith(null, "", window.location.href);
        });

        it("opens the Simulation once the Threshold is through and the Collection has loaded", async () => {
            const { user } = renderHost({ kind: "game", gamePath: "/g/ff7" });

            const dialog = await openScreens(user);

            expect(dialog).toHaveAttribute("data-entry", "game");
            expect(dialog).toHaveTextContent("6 games");
            expect(dialog).toHaveAttribute("data-closing", "false");
            expect(screen.queryByTestId("threshold-in")).toBeNull();
        });

        it("waits for the Collection when the Threshold finishes first", async () => {
            let resolveFetch: (value: unknown) => void = () => {};
            fetchMock.mockReturnValue(new Promise((resolve) => (resolveFetch = resolve)));
            const { user } = renderHost();

            await user.click(screen.getByRole("button", { name: "complete" }));

            expect(screen.getByTestId("threshold-in")).toBeInTheDocument();
            expect(screen.queryByRole("dialog")).toBeNull();

            await act(async () => {
                resolveFetch({ ok: true, json: () => Promise.resolve(aCollection()) });
            });

            expect(await screen.findByRole("dialog", { name: "Final Fantasy VII" })).toBeInTheDocument();
        });

        it("plays the Prelude only while the Simulation is open", async () => {
            const { user } = renderHost();

            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", false);

            await openScreens(user);

            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", true);

            await user.click(screen.getByRole("button", { name: "leave" }));

            expect(screen.getByRole("dialog")).toHaveAttribute("data-closing", "true");
            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", true);
        });
    });

    describe("leaving", () => {
        it("collapses, goes out through the Threshold, then gives the history entry back and closes", async () => {
            const { user, onClosed } = renderHost();
            const dialog = await openScreens(user);

            await user.click(screen.getByRole("button", { name: "leave" }));

            expect(dialog).toHaveAttribute("data-closing", "true");
            expect(await screen.findByTestId("threshold-out")).toBeInTheDocument();
            expect(screen.queryByRole("dialog")).toBeNull();
            expect(onClosed).not.toHaveBeenCalled();

            await user.click(screen.getByRole("button", { name: "complete" }));

            expect(back).toHaveBeenCalledOnce();
            expect(replace).not.toHaveBeenCalled();
            expect(onClosed).toHaveBeenCalledOnce();
            expect(useSoundtrack).toHaveBeenLastCalledWith("/media/audio/final-fantasy-7-prelude.mp3", false);
        });

        it("does not ask about sound on the way out", async () => {
            const { user } = renderHost();
            await openScreens(user);

            await user.click(screen.getByRole("button", { name: "leave" }));

            expect(await screen.findByTestId("threshold-out")).toHaveAttribute("data-ask-sound", "false");
        });

        it("goes out without waiting for the collapse when the Motion Preference is off", async () => {
            writeMotion("off");
            const { user } = renderHost();
            await openScreens(user);
            vi.useFakeTimers();

            await act(async () => {
                screen.getByRole("button", { name: "leave" }).click();
            });
            await act(async () => {
                vi.advanceTimersByTime(0);
            });

            expect(screen.getByTestId("threshold-out")).toBeInTheDocument();
            vi.useRealTimers();
        });

        it("keeps the collapse for 240 ms when motion is on", async () => {
            const { user } = renderHost();
            await openScreens(user);
            vi.useFakeTimers();

            await act(async () => {
                screen.getByRole("button", { name: "leave" }).click();
            });
            await act(async () => {
                vi.advanceTimersByTime(239);
            });

            expect(screen.queryByTestId("threshold-out")).toBeNull();

            await act(async () => {
                vi.advanceTimersByTime(1);
            });

            expect(screen.getByTestId("threshold-out")).toBeInTheDocument();
            vi.useRealTimers();
        });

        it("navigates to the chosen Game in place of the history entry instead of going back", async () => {
            const { user, onClosed } = renderHost();
            await openScreens(user);

            await user.click(screen.getByRole("button", { name: "leave to a game" }));
            await user.click(await screen.findByRole("button", { name: "complete" }));

            expect(replace).toHaveBeenCalledExactlyOnceWith("/videogames/console/c/game/g");
            expect(back).not.toHaveBeenCalled();
            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("closes without a transition when the prompt is aborted, giving the history entry back", async () => {
            const { user, onClosed } = renderHost();

            await user.click(screen.getByRole("button", { name: "abort" }));

            expect(back).toHaveBeenCalledOnce();
            expect(onClosed).toHaveBeenCalledOnce();
            expect(screen.queryByTestId("threshold-out")).toBeNull();
        });

        it("goes out through the Threshold on browser Back, without giving the entry back twice", async () => {
            const { user, onClosed } = renderHost();
            const dialog = await openScreens(user);

            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(dialog).toHaveAttribute("data-closing", "true");
            await user.click(await screen.findByRole("button", { name: "complete" }));

            expect(back).not.toHaveBeenCalled();
            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("closes at once on browser Back before the Simulation has opened", () => {
            const { onClosed } = renderHost();

            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(onClosed).toHaveBeenCalledOnce();
            expect(back).not.toHaveBeenCalled();
            expect(screen.queryByTestId("threshold-out")).toBeNull();
        });

        it("ignores the popstate that its own history.back() causes", async () => {
            const { user, onClosed } = renderHost();
            await openScreens(user);
            await user.click(screen.getByRole("button", { name: "leave" }));
            await user.click(await screen.findByRole("button", { name: "complete" }));

            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("does not start the collapse again on browser Back while already going out", async () => {
            const { user } = renderHost();
            await openScreens(user);
            await user.click(screen.getByRole("button", { name: "leave" }));
            await screen.findByTestId("threshold-out");

            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(screen.getByTestId("threshold-out")).toBeInTheDocument();
            expect(screen.queryByRole("dialog")).toBeNull();
        });

        it("does not close twice when the popstate of its own history.back() arrives", async () => {
            const { user, onClosed } = renderHost();

            await user.click(screen.getByRole("button", { name: "abort" }));
            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(onClosed).toHaveBeenCalledOnce();
        });

        it("cancels a collapse in progress when it goes away", async () => {
            const { user, unmount } = renderHost();
            await openScreens(user);
            vi.useFakeTimers();

            await act(async () => {
                screen.getByRole("button", { name: "leave" }).click();
            });
            unmount();

            expect(vi.getTimerCount()).toBe(0);
            vi.useRealTimers();
        });

        it("stops listening to popstate once closed", async () => {
            const removeEventListener = vi.spyOn(window, "removeEventListener");
            const { user, onClosed, unmount } = renderHost();
            await openScreens(user);
            unmount();

            expect(removeEventListener).toHaveBeenCalledWith("popstate", expect.any(Function));

            act(() => {
                window.dispatchEvent(new PopStateEvent("popstate"));
            });

            expect(onClosed).not.toHaveBeenCalled();
        });
    });

    describe("the site's own rain", () => {
        it("keeps running while the Threshold plays in, and pauses once the Simulation covers the page", async () => {
            const { user } = renderHost();

            expect(isMatrixRainPaused()).toBe(false);

            await openScreens(user);

            expect(isMatrixRainPaused()).toBe(true);
        });

        it("stays paused while the Simulation collapses, and runs again when the Threshold plays out", async () => {
            const { user } = renderHost();
            await openScreens(user);

            await user.click(screen.getByRole("button", { name: "leave" }));
            expect(screen.getByRole("dialog")).toHaveAttribute("data-closing", "true");
            expect(isMatrixRainPaused()).toBe(true);

            await screen.findByTestId("threshold-out");

            expect(isMatrixRainPaused()).toBe(false);
        });

        it("runs again when the Simulation goes away while it covers the page", async () => {
            const { user, unmount } = renderHost();
            await openScreens(user);

            unmount();

            expect(isMatrixRainPaused()).toBe(false);
        });
    });

    describe("when the Collection cannot be loaded", () => {
        it("closes without a transition on a failed request", async () => {
            fetchMock.mockRejectedValue(new Error("offline"));
            const { onClosed } = renderHost();

            await waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
            expect(back).toHaveBeenCalledOnce();
        });

        it("closes without a transition on an error response", async () => {
            fetchMock.mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({}) });
            const { onClosed } = renderHost();

            await waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
        });

        it("does not close for a request answered after the Simulation went away", async () => {
            let rejectFetch: (reason: unknown) => void = () => {};
            fetchMock.mockReturnValue(new Promise((_resolve, reject) => (rejectFetch = reject)));
            const { onClosed, unmount } = renderHost();

            unmount();
            await act(async () => {
                rejectFetch(new Error("late"));
            });

            expect(onClosed).not.toHaveBeenCalled();
        });
    });
});
