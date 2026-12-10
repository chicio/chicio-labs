import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createSwirlRenderer, type SwirlFrame } from "@/lib/threshold/swirl-renderer";
import { playSwirlSound } from "@/lib/threshold/play-swirl-sound";
import { thresholdDuration } from "@/lib/threshold/timeline";
import { Threshold, type ThresholdProps } from "./threshold";

vi.mock("@/lib/threshold/swirl-renderer", () => ({ createSwirlRenderer: vi.fn() }));
vi.mock("@/lib/threshold/play-swirl-sound", () => ({ playSwirlSound: vi.fn() }));

const createRenderer = vi.mocked(createSwirlRenderer);
const playSound = vi.mocked(playSwirlSound);

const renderThreshold = (overrides: Partial<ThresholdProps> = {}) => {
    const props: ThresholdProps = {
        direction: "in",
        name: "Final Fantasy VII",
        askSound: false,
        soundOn: false,
        swirlSoundUrl: "/media/audio/final-fantasy-7-battle-swirl.mp3",
        onSoundAnswer: vi.fn(),
        onComplete: vi.fn(),
        onAbort: vi.fn(),
        ...overrides,
    };

    return { props, ...render(<Threshold {...props} />) };
};

const stage = (container: HTMLElement) => container.querySelector<HTMLElement>('[aria-hidden="true"]')!;

const advance = (ms: number) => {
    act(() => {
        vi.advanceTimersByTime(ms);
    });
};

const advanceInSteps = (ms: number, step = 100) => {
    for (let elapsed = 0; elapsed < ms; elapsed += step) {
        advance(step);
    }
};

describe("Threshold", () => {
    let renderFrame: Mock<(frame: SwirlFrame) => void>;
    let dispose: Mock<() => void>;

    beforeEach(() => {
        localStorage.clear();
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
        renderFrame = vi.fn<(frame: SwirlFrame) => void>();
        dispose = vi.fn<() => void>();
        createRenderer.mockReturnValue({ render: renderFrame, dispose });
        playSound.mockReturnValue(vi.fn());
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    describe("the sound prompt", () => {
        it("asks about sound as a labelled dialog in Terminal Chrome while the visitor has never chosen", () => {
            renderThreshold({ askSound: true });

            const dialog = screen.getByRole("dialog", { name: "Load Final Fantasy VII" });

            expect(dialog).toHaveTextContent("> load final_fantasy_vii");
            expect(dialog).toHaveTextContent("sound? [Y/n]");
            expect(dialog).toHaveFocus();
            expect(dialog).toHaveAttribute("tabindex", "-1");
            expect(dialog).toHaveAttribute("aria-modal", "true");
        });

        it.each([
            ["in", false],
            ["out", true],
        ] as const)("does not ask going %s when askSound is %s", (direction, askSound) => {
            renderThreshold({ direction, askSound });

            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it.each([
            ["Y", "{Shift>}y{/Shift}", "effects-and-music"],
            ["y", "y", "effects-and-music"],
            ["Enter", "{Enter}", "effects-and-music"],
            ["n", "n", "off"],
        ])("answers on %s", async (_label, keys, answer) => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            await user.keyboard(keys);

            expect(props.onSoundAnswer).toHaveBeenCalledTimes(1);
            expect(props.onSoundAnswer).toHaveBeenCalledWith(answer);
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it("aborts on Escape without answering", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            await user.keyboard("{Escape}");

            expect(props.onAbort).toHaveBeenCalledTimes(1);
            expect(props.onSoundAnswer).not.toHaveBeenCalled();
            expect(screen.getByRole("dialog")).toBeInTheDocument();
        });

        it("claims the keys it answers, so they do not also act on the page, and leaves the others alone", () => {
            renderThreshold({ askSound: true });
            const dialog = screen.getByRole("dialog");

            expect(fireEvent.keyDown(dialog, { key: "q" })).toBe(true);
            expect(fireEvent.keyDown(dialog, { key: "Escape" })).toBe(false);
            expect(fireEvent.keyDown(dialog, { key: "n" })).toBe(false);
        });

        it("answers a letter key even while a button has the focus", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            screen.getByRole("button", { name: /^Y,/ }).focus();
            await user.keyboard("n");

            expect(props.onSoundAnswer).toHaveBeenCalledTimes(1);
            expect(props.onSoundAnswer).toHaveBeenCalledWith("off");
        });

        it("ignores other keys", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            await user.keyboard("q");

            expect(props.onSoundAnswer).not.toHaveBeenCalled();
            expect(props.onAbort).not.toHaveBeenCalled();
        });

        it("answers with the on-screen buttons", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            await user.click(screen.getByRole("button", { name: /^n,/ }));

            expect(props.onSoundAnswer).toHaveBeenCalledWith("off");
        });

        it("lets Enter on the focused [n] button answer n, not y", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            screen.getByRole("button", { name: /^n,/ }).focus();
            await user.keyboard("{Enter}");

            expect(props.onSoundAnswer).toHaveBeenCalledTimes(1);
            expect(props.onSoundAnswer).toHaveBeenCalledWith("off");
        });

        it("answers y with the [Y] button", async () => {
            const user = userEvent.setup();
            const { props } = renderThreshold({ askSound: true });

            await user.click(screen.getByRole("button", { name: /^Y,/ }));

            expect(props.onSoundAnswer).toHaveBeenCalledWith("effects-and-music");
        });

        it("does not complete before the visitor has answered", () => {
            vi.useFakeTimers();
            const { props } = renderThreshold({ askSound: true });

            advance(thresholdDuration * 2);

            expect(props.onComplete).not.toHaveBeenCalled();
            expect(createRenderer).not.toHaveBeenCalled();
        });
    });

    describe("the crossfade path", () => {
        beforeEach(() => {
            vi.useFakeTimers();
            localStorage.setItem("fabrizioduroni_motion", "off");
        });

        it("goes in over 200 ms with no rain and no swirl, then completes", () => {
            const { props, container } = renderThreshold();

            expect(container.querySelector("canvas")).not.toBeInTheDocument();
            expect(stage(container).style.opacity).toBe("0");

            advance(16);

            expect(stage(container).style.opacity).toBe("1");
            expect(stage(container).style.transition).toBe("opacity 200ms linear");
            expect(props.onComplete).not.toHaveBeenCalled();

            advance(200);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
            expect(createRenderer).not.toHaveBeenCalled();
        });

        it("goes out from black to the page over 200 ms, then completes", () => {
            const { props, container } = renderThreshold({ direction: "out" });

            expect(stage(container).style.opacity).toBe("1");

            advance(16);

            expect(stage(container).style.opacity).toBe("0");

            advance(200);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
        });

        it("completes after the sound prompt is answered", () => {
            const { props } = renderThreshold({ askSound: true });

            fireEvent.keyDown(screen.getByRole("dialog"), { key: "n" });
            advance(250);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
        });

        it("does not complete after it is unmounted", () => {
            const { props, unmount } = renderThreshold();

            unmount();
            advance(500);

            expect(props.onComplete).not.toHaveBeenCalled();
        });

        it("never plays the swirl sound", () => {
            renderThreshold({ soundOn: true });

            advance(500);

            expect(playSound).not.toHaveBeenCalled();
        });

        it("is chosen as well when the operating system asks for reduced motion", () => {
            localStorage.clear();
            const list = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
            vi.stubGlobal(
                "matchMedia",
                vi.fn(() => list),
            );

            const { props, container } = renderThreshold();

            expect(container.querySelector("canvas")).not.toBeInTheDocument();

            advance(250);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
            expect(createRenderer).not.toHaveBeenCalled();

            vi.unstubAllGlobals();
        });
    });

    describe("without WebGL2", () => {
        it("falls back to the crossfade and still completes", () => {
            vi.useFakeTimers();
            createRenderer.mockReturnValue(null);

            const { props, container } = renderThreshold();

            advance(16);
            advance(16);

            expect(container.querySelector("canvas")).not.toBeInTheDocument();

            advance(250);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
        });
    });

    describe("the swirl path", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        it("draws the rain on a 2D canvas and swirls it on a second canvas", () => {
            const { container } = renderThreshold();

            expect(container.querySelectorAll("canvas")).toHaveLength(2);
        });

        it("starts with the live rain, and hands the swirl its frame when the swirl begins, winding it up", () => {
            renderThreshold();

            advance(16);

            expect(createRenderer).toHaveBeenCalledTimes(1);
            expect(createRenderer.mock.calls[0][0]).toBeInstanceOf(HTMLCanvasElement);
            expect(createRenderer.mock.calls[0][1]).toBeInstanceOf(HTMLCanvasElement);
            expect(createRenderer.mock.calls[0][0]).not.toBe(createRenderer.mock.calls[0][1]);
            expect(renderFrame).not.toHaveBeenCalled();

            advance(360);

            expect(renderFrame).not.toHaveBeenCalled();

            advance(60);

            expect(renderFrame.mock.calls[0][0].strength).toBeLessThan(0.01);
            expect(renderFrame.mock.calls[0][0].cover).toBe(0);

            advance(400);

            const { strength, cover } = renderFrame.mock.calls[renderFrame.mock.calls.length - 1][0];

            expect(strength).toBeCloseTo(0.25, 1);
            expect(cover).toBe(0);
        });

        it("shows the live rain, not the swirl canvas, until the swirl begins, then the swirl canvas", () => {
            const { container } = renderThreshold();
            const swirl = () => container.querySelectorAll("canvas")[1];

            expect(swirl()).toHaveClass("invisible");

            advance(16 + 380);

            expect(swirl()).toHaveClass("invisible");

            advance(80);

            expect(swirl()).not.toHaveClass("invisible");

            advance(thresholdDuration);

            expect(swirl()).not.toHaveClass("invisible");
        });

        it("renders a frame per animation frame, and re-renders React only when the opacity changes", () => {
            const { container } = renderThreshold();

            advance(16);

            expect(stage(container).style.opacity).toBe("0");

            advance(thresholdDuration - 300);

            expect(stage(container).style.opacity).toBe("1");
            expect(stage(container).style.transition).toBe("");
        });

        it("covers the rain with the black ground and completes once, releasing the renderer", () => {
            const { props } = renderThreshold();

            advance(thresholdDuration + 100);

            expect(renderFrame.mock.calls[renderFrame.mock.calls.length - 1][0]).toEqual({ strength: 1, cover: 1 });
            expect(props.onComplete).toHaveBeenCalledTimes(1);
            expect(dispose).toHaveBeenCalledTimes(0);

            advance(1000);

            expect(props.onComplete).toHaveBeenCalledTimes(1);
        });

        it("goes out from the black ground, unwinding the swirl, to nothing", () => {
            const { props, container } = renderThreshold({ direction: "out" });

            advance(16);

            expect(renderFrame.mock.calls[0][0]).toEqual({ strength: 1, cover: 1 });
            expect(stage(container).style.opacity).toBe("1");

            advance(thresholdDuration + 100);

            expect(renderFrame.mock.calls[renderFrame.mock.calls.length - 1][0].strength).toBeLessThan(0.01);
            expect(renderFrame.mock.calls[renderFrame.mock.calls.length - 1][0].cover).toBe(0);
            expect(stage(container).style.opacity).toBe("0");
            expect(props.onComplete).toHaveBeenCalledTimes(1);
        });

        it("goes out showing the swirl canvas from the first frame, and the live rain again for the last 400 ms", () => {
            const { container } = renderThreshold({ direction: "out" });
            const swirl = () => container.querySelectorAll("canvas")[1];

            advance(16);

            expect(swirl()).not.toHaveClass("invisible");

            advance(1060);
            const frames = renderFrame.mock.calls.length;

            expect(swirl()).toHaveClass("invisible");

            advance(200);

            expect(renderFrame).toHaveBeenCalledTimes(frames);
        });

        it("stops and releases the renderer when unmounted midway", () => {
            const { props, unmount } = renderThreshold();

            advance(300);
            unmount();
            const frames = renderFrame.mock.calls.length;
            advance(thresholdDuration * 2);

            expect(dispose).toHaveBeenCalledTimes(1);
            expect(renderFrame).toHaveBeenCalledTimes(frames);
            expect(props.onComplete).not.toHaveBeenCalled();
        });

        it("plays the swirl sound when the swirl begins, if sound is on", () => {
            renderThreshold({ soundOn: true });

            advance(300);

            expect(playSound).not.toHaveBeenCalled();

            advance(500);

            expect(playSound).toHaveBeenCalledTimes(1);
            expect(playSound).toHaveBeenCalledWith("/media/audio/final-fantasy-7-battle-swirl.mp3");

            advance(thresholdDuration);

            expect(playSound).toHaveBeenCalledTimes(1);
        });

        it("keeps the swirl sound playing to its end when the swirl phase passes, and stops it on unmount", () => {
            const stop = vi.fn();
            playSound.mockReturnValue(stop);
            const { unmount } = renderThreshold({ soundOn: true });

            advance(800);
            advance(thresholdDuration - 900);

            expect(playSound).toHaveBeenCalledTimes(1);

            expect(stop).not.toHaveBeenCalled();

            unmount();

            expect(stop).toHaveBeenCalledTimes(1);
        });

        it("does not play the swirl sound again when the motion preference is turned off mid-swirl", () => {
            renderThreshold({ soundOn: true });

            advance(800);

            expect(playSound).toHaveBeenCalledTimes(1);

            act(() => {
                localStorage.setItem("fabrizioduroni_motion", "off");
                window.dispatchEvent(new Event("motion-change"));
            });
            advance(100);

            expect(playSound).toHaveBeenCalledTimes(1);
        });

        it("stays silent with sound off, and going out", () => {
            const { unmount } = renderThreshold({ soundOn: false });
            advanceInSteps(thresholdDuration);

            expect(playSound).not.toHaveBeenCalled();

            unmount();
            renderThreshold({ soundOn: true, direction: "out" });
            advanceInSteps(thresholdDuration);

            expect(playSound).not.toHaveBeenCalled();
        });

        it("uses the latest callbacks and sound setting, not the ones it was mounted with", () => {
            const first = renderThreshold({ soundOn: false });
            const onComplete = vi.fn();

            first.rerender(<Threshold {...first.props} soundOn onComplete={onComplete} />);
            advanceInSteps(thresholdDuration + 100);

            expect(first.props.onComplete).not.toHaveBeenCalled();
            expect(onComplete).toHaveBeenCalledTimes(1);
            expect(playSound).toHaveBeenCalledTimes(1);
        });

        it("starts the swirl only after the sound prompt is answered", () => {
            const { container } = renderThreshold({ askSound: true });

            expect(container.querySelector("canvas")).not.toBeInTheDocument();

            fireEvent.keyDown(screen.getByRole("dialog"), { key: "y" });
            advance(16);

            expect(container.querySelectorAll("canvas")).toHaveLength(2);
            expect(createRenderer).toHaveBeenCalledTimes(1);
        });
    });

    describe("the announcement", () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        it.each([
            ["in", "Loading Final Fantasy VII"],
            ["out", "Leaving Final Fantasy VII"],
        ] as const)("tells assistive technology it is going %s", (direction, text) => {
            renderThreshold({ direction });

            expect(screen.getByRole("status")).toBeEmptyDOMElement();

            advance(100);

            expect(screen.getByRole("status")).toHaveTextContent(text);
            expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
        });

        it("announces again when the Simulation or the direction changes", () => {
            const { props, rerender } = renderThreshold();

            advance(100);
            rerender(<Threshold {...props} name="Chrono Trigger" />);
            advance(100);

            expect(screen.getByRole("status")).toHaveTextContent("Loading Chrono Trigger");

            rerender(<Threshold {...props} name="Chrono Trigger" direction="out" />);
            advance(100);

            expect(screen.getByRole("status")).toHaveTextContent("Leaving Chrono Trigger");
        });

        it("never shows the old announcement when the Simulation or the direction changes before it fires", () => {
            const { props, rerender } = renderThreshold();

            advance(30);
            rerender(<Threshold {...props} name="Chrono Trigger" />);
            advance(30);

            expect(screen.getByRole("status")).not.toHaveTextContent("Final Fantasy VII");

            advance(30);

            expect(screen.getByRole("status")).toHaveTextContent("Loading Chrono Trigger");

            rerender(<Threshold {...props} name="Chrono Trigger" direction="out" />);
            advance(30);

            expect(screen.getByRole("status")).not.toHaveTextContent("Leaving");
            expect(screen.getByRole("status")).toHaveTextContent("Loading Chrono Trigger");

            advance(30);

            expect(screen.getByRole("status")).toHaveTextContent("Leaving Chrono Trigger");
        });
    });
});
