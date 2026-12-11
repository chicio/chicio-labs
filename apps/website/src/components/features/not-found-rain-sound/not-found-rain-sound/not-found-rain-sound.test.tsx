import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
    MatrixRain,
    requestRainSoundSilence,
    writeMotion,
    writeRainSound,
    writeSound,
    type SoundLevel,
} from "matrix-design-system";
import { trackWith } from "@/lib/tracking/tracking";
import { tracking } from "@/types/configuration/tracking";
import { NotFoundRainSound } from "./not-found-rain-sound";

vi.mock("@/lib/tracking/tracking", () => ({ trackWith: vi.fn() }));

type FakeState = "running" | "suspended";

class FakeNode {
    type = "";
    value = 0;
    gain = new FakeNode.Param();
    frequency = new FakeNode.Param();
    delayTime = new FakeNode.Param();
    pan = new FakeNode.Param();
    onended: (() => void) | null = null;
    connect = vi.fn();
    disconnect = vi.fn();
    start = vi.fn();
    stop = vi.fn();

    static Param = class {
        value = 0;
        setValueAtTime = vi.fn();
        linearRampToValueAtTime = vi.fn();
        setTargetAtTime = vi.fn();
    };
}

class FakeAudioContext {
    static instances: FakeAudioContext[] = [];
    static initialState: FakeState = "running";

    state: FakeState = FakeAudioContext.initialState;
    currentTime = 0;
    destination = new FakeNode();
    private listeners: Array<() => void> = [];
    addEventListener = vi.fn((_: string, listener: () => void) => {
        this.listeners.push(listener);
    });
    resume = vi.fn(() => {
        this.changeState("running");

        return Promise.resolve();
    });

    constructor() {
        FakeAudioContext.instances.push(this);
    }

    changeState(state: FakeState) {
        this.state = state;
        this.listeners.forEach((listener) => listener());
    }

    createGain = () => new FakeNode();
    createOscillator = () => new FakeNode();
    createStereoPanner = () => new FakeNode();
    createDelay = () => new FakeNode();
    createBiquadFilter = () => new FakeNode();
}

const setAudioState = (state: FakeState) => {
    FakeAudioContext.initialState = state;
    FakeAudioContext.instances.forEach((instance) => {
        act(() => instance.changeState(state));
    });
};

const playButton = () => screen.queryByRole("button", { name: "Play rain sound" });
const pauseButton = () => screen.queryByRole("button", { name: "Pause rain sound" });

const renderPage = async () => {
    render(
        <>
            <MatrixRain />
            <NotFoundRainSound />
        </>,
    );
    await act(async () => {
        await Promise.resolve();
    });
};

describe("NotFoundRainSound", () => {
    beforeEach(() => {
        localStorage.clear();
        setAudioState("running");
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.mocked(trackWith).mockClear();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("at effects and music (the default)", () => {
        it("plays the Rain Sound on its own, with no switch, and offers to pause it", async () => {
            await renderPage();

            expect(pauseButton()).toBeInTheDocument();
            expect(playButton()).not.toBeInTheDocument();
            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBeNull();
        });

        it("offers to play while the browser has not let audio start, and offers to pause once it has", async () => {
            setAudioState("suspended");

            await renderPage();

            expect(playButton()).toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();

            setAudioState("running");

            expect(pauseButton()).toBeInTheDocument();
            expect(playButton()).not.toBeInTheDocument();
        });

        it("keeps a Play control after the visitor pauses, so the Rain Sound can come back", async () => {
            await renderPage();

            fireEvent.click(pauseButton()!);

            expect(playButton()).toBeInTheDocument();

            fireEvent.click(playButton()!);

            expect(pauseButton()).toBeInTheDocument();
        });
    });

    describe.each<SoundLevel>(["off", "effects"])("at the lower level %s", (level) => {
        beforeEach(() => {
            writeSound(level);
        });

        it("does not start on its own, and offers to play", async () => {
            await renderPage();

            expect(playButton()).toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();
        });

        it("plays when the visitor presses Play, and writes neither the Sound Preference nor the switch", async () => {
            await renderPage();

            fireEvent.click(playButton()!);

            expect(pauseButton()).toBeInTheDocument();
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe(level);
            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBeNull();
        });

        it("goes quiet on Pause, and the Sound Preference stays what it was", async () => {
            await renderPage();

            fireEvent.click(playButton()!);
            fireEvent.click(pauseButton()!);

            expect(playButton()).toBeInTheDocument();
            expect(localStorage.getItem("fabrizioduroni_sound")).toBe(level);
        });
    });

    describe("choosing off", () => {
        it("ends an explicit Play, and a later click plays again", async () => {
            writeSound("effects");
            await renderPage();
            fireEvent.click(playButton()!);
            expect(pauseButton()).toBeInTheDocument();

            act(() => {
                writeSound("off");
            });

            expect(playButton()).toBeInTheDocument();

            fireEvent.click(playButton()!);

            expect(pauseButton()).toBeInTheDocument();
        });
    });

    describe("the Rain Sound switch", () => {
        it("is never written by the page, whatever the visitor presses", async () => {
            writeRainSound(true);
            await renderPage();

            fireEvent.click(pauseButton()!);
            fireEvent.click(playButton()!);

            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBe("on");
        });
    });

    describe("while an Easter Egg is open", () => {
        it("silences the Rain Sound, explicit Play included, and brings it back when the egg closes", async () => {
            writeSound("effects");
            await renderPage();
            fireEvent.click(playButton()!);
            expect(pauseButton()).toBeInTheDocument();

            let release = () => {};
            act(() => {
                release = requestRainSoundSilence();
            });

            expect(pauseButton()).not.toBeInTheDocument();
            expect(playButton()).toBeInTheDocument();

            act(() => release());

            expect(pauseButton()).toBeInTheDocument();
        });

        it("shows no Pause control at effects and music while silenced", async () => {
            await renderPage();

            let release = () => {};
            act(() => {
                release = requestRainSoundSilence();
            });

            expect(pauseButton()).not.toBeInTheDocument();

            act(() => release());
        });
    });

    describe("when the rain is not falling (the Motion Preference is off)", () => {
        it.each<SoundLevel>(["off", "effects", "effects-and-music"])("renders no control at %s", async (level) => {
            writeSound(level);
            writeMotion("off");

            await renderPage();

            expect(playButton()).not.toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();
        });
    });

    describe("tracking", () => {
        it("tracks every press of the control", async () => {
            writeSound("effects");
            await renderPage();

            fireEvent.click(playButton()!);
            fireEvent.click(pauseButton()!);

            expect(trackWith).toHaveBeenCalledTimes(2);
            expect(trackWith).toHaveBeenCalledWith({
                category: tracking.category.notfound,
                label: tracking.label.body,
                action: tracking.action.notfound_toggle_rain_sound,
            });
            expect(tracking.action.notfound_toggle_rain_sound).toBe("notfound_toggle_rain_sound");
        });

        it("tracks nothing for the Rain Sound starting on its own", async () => {
            await renderPage();

            expect(trackWith).not.toHaveBeenCalled();
        });
    });
});
