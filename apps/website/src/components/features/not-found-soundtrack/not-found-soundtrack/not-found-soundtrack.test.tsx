import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { hasChosenSound, readSound, writeSound, type SoundLevel } from "matrix-design-system";
import { closeEasterEgg, openEasterEgg } from "@/lib/easter-eggs/easter-egg-overlay-state";
import { trackWith } from "@/lib/tracking/tracking";
import { tracking } from "@/types/configuration/tracking";
import { NotFoundSoundtrack } from "./not-found-soundtrack";

vi.mock("@/lib/tracking/tracking", () => ({ trackWith: vi.fn() }));

class FakeAudio {
    static instances: FakeAudio[] = [];
    static playResult: () => Promise<void> = () => Promise.resolve();

    loop = false;
    volume = 1;
    play = vi.fn(() => FakeAudio.playResult());
    pause = vi.fn();
    load = vi.fn();
    removeAttribute = vi.fn();
    addEventListener = vi.fn();
    removeEventListener = vi.fn();

    constructor(public src: string) {
        FakeAudio.instances.push(this);
    }
}

const blockAutoplay = () => {
    FakeAudio.playResult = () =>
        Promise.reject(Object.assign(new Error("autoplay refused"), { name: "NotAllowedError" }));
};

const setOnline = (online: boolean) => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
    window.dispatchEvent(new Event(online ? "online" : "offline"));
};

const flush = async () => {
    await act(async () => {
        for (let tick = 0; tick < 5; tick++) {
            await Promise.resolve();
        }
    });
};

const renderSoundtrack = async () => {
    render(<NotFoundSoundtrack />);
    await flush();
};

const playButton = () => screen.queryByRole("button", { name: "Play music" });
const pauseButton = () => screen.queryByRole("button", { name: "Pause music" });

describe("NotFoundSoundtrack", () => {
    beforeEach(() => {
        localStorage.clear();
        FakeAudio.instances = [];
        FakeAudio.playResult = () => Promise.resolve();
        vi.stubGlobal("Audio", FakeAudio);
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
        vi.mocked(trackWith).mockClear();
    });

    afterEach(() => {
        act(() => {
            closeEasterEgg();
        });
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe("at effects and music (the default)", () => {
        it("autoplays the 404 track and offers to pause it", async () => {
            await renderSoundtrack();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(FakeAudio.instances[0].src).toBe("/media/audio/the-matrix-404.mp3");
            expect(FakeAudio.instances[0].play).toHaveBeenCalled();
            expect(pauseButton()).toBeInTheDocument();
        });

        it("offers to play when the browser blocks autoplay", async () => {
            blockAutoplay();

            await renderSoundtrack();

            expect(playButton()).toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();
        });

        it("shows no control while the music is still starting", () => {
            FakeAudio.playResult = () => new Promise(() => {});

            render(<NotFoundSoundtrack />);

            expect(playButton()).not.toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();
        });

        it("keeps a Play control after the visitor pauses, so the music can come back", async () => {
            await renderSoundtrack();

            fireEvent.click(pauseButton()!);
            await flush();

            expect(playButton()).toBeInTheDocument();
        });
    });

    describe.each<SoundLevel>(["off", "effects"])("at the lower level %s", (level) => {
        beforeEach(() => {
            writeSound(level);
        });

        it("never autoplays, and offers to play", async () => {
            await renderSoundtrack();

            expect(FakeAudio.instances).toHaveLength(0);
            expect(playButton()).toBeInTheDocument();
        });

        it("plays the track when the visitor presses play, as an explicit click", async () => {
            await renderSoundtrack();

            fireEvent.click(playButton()!);
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(FakeAudio.instances[0].src).toBe("/media/audio/the-matrix-404.mp3");
            expect(FakeAudio.instances[0].play).toHaveBeenCalled();
            expect(pauseButton()).toBeInTheDocument();
        });

        it("never changes the Sound Preference when pressed", async () => {
            await renderSoundtrack();

            fireEvent.click(playButton()!);
            await flush();
            fireEvent.click(pauseButton()!);
            await flush();

            expect(readSound()).toBe(level);
        });
    });

    describe("the Sound Preference when nothing was chosen", () => {
        it("is still not chosen after pressing the control", async () => {
            blockAutoplay();
            await renderSoundtrack();

            fireEvent.click(playButton()!);
            await flush();

            expect(hasChosenSound()).toBe(false);
            expect(readSound()).toBe("effects-and-music");
        });
    });

    describe("offline", () => {
        it("renders no control and plays nothing", async () => {
            vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

            await renderSoundtrack();

            expect(FakeAudio.instances).toHaveLength(0);
            expect(playButton()).not.toBeInTheDocument();
            expect(pauseButton()).not.toBeInTheDocument();
        });

        it.each<SoundLevel>(["off", "effects"])("renders no control at %s either", async (level) => {
            writeSound(level);
            vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

            await renderSoundtrack();

            expect(playButton()).not.toBeInTheDocument();
        });

        it("stops the music and removes the control when the connection drops", async () => {
            await renderSoundtrack();
            expect(pauseButton()).toBeInTheDocument();

            await act(async () => {
                setOnline(false);
            });

            expect(FakeAudio.instances[0].pause).toHaveBeenCalled();
            expect(pauseButton()).not.toBeInTheDocument();
            expect(playButton()).not.toBeInTheDocument();
        });

        it("starts the music when the connection comes back", async () => {
            vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
            await renderSoundtrack();
            expect(FakeAudio.instances).toHaveLength(0);

            await act(async () => {
                setOnline(true);
            });
            await flush();

            expect(FakeAudio.instances).toHaveLength(1);
            expect(pauseButton()).toBeInTheDocument();
        });
    });

    describe("while an Easter Egg is open", () => {
        const open = async () => {
            await act(async () => {
                openEasterEgg("the-one");
            });
            await flush();
        };

        const close = async () => {
            await act(async () => {
                closeEasterEgg();
            });
            await flush();
        };

        it("stops the autoplayed track, and plays it again when the egg closes", async () => {
            await renderSoundtrack();
            expect(FakeAudio.instances).toHaveLength(1);

            await open();

            expect(FakeAudio.instances[0].pause).toHaveBeenCalled();
            expect(pauseButton()).not.toBeInTheDocument();

            await close();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(FakeAudio.instances[1].play).toHaveBeenCalled();
            expect(pauseButton()).toBeInTheDocument();
        });

        it("stops a track the visitor pressed Play on, and plays it again when the egg closes", async () => {
            writeSound("effects");
            await renderSoundtrack();
            fireEvent.click(playButton()!);
            await flush();
            expect(FakeAudio.instances).toHaveLength(1);

            await open();

            expect(FakeAudio.instances[0].pause).toHaveBeenCalled();

            await close();

            expect(FakeAudio.instances).toHaveLength(2);
            expect(FakeAudio.instances[1].play).toHaveBeenCalled();
            expect(pauseButton()).toBeInTheDocument();
        });

        it("keeps a Pause paused after the egg closes", async () => {
            await renderSoundtrack();
            fireEvent.click(pauseButton()!);
            await flush();
            const created = FakeAudio.instances.length;

            await open();
            await close();

            expect(FakeAudio.instances).toHaveLength(created);
            expect(playButton()).toBeInTheDocument();
        });

        it("starts nothing when the egg closes at a level where nothing plays on its own", async () => {
            writeSound("effects");
            await renderSoundtrack();

            await open();
            await close();

            expect(FakeAudio.instances).toHaveLength(0);
            expect(playButton()).toBeInTheDocument();
        });
    });

    describe("tracking", () => {
        it("tracks every press of the control", async () => {
            writeSound("effects");
            await renderSoundtrack();

            fireEvent.click(playButton()!);
            await flush();
            fireEvent.click(pauseButton()!);

            expect(trackWith).toHaveBeenCalledTimes(2);
            expect(trackWith).toHaveBeenCalledWith({
                category: tracking.category.notfound,
                label: tracking.label.body,
                action: tracking.action.notfound_toggle_music,
            });
            expect(tracking.action.notfound_toggle_music).toBe("notfound_toggle_music");
        });

        it("tracks nothing for the autoplay itself", async () => {
            await renderSoundtrack();

            expect(trackWith).not.toHaveBeenCalled();
        });
    });

    describe("a missing track", () => {
        it("stays silent without throwing when the file fails to load", async () => {
            FakeAudio.playResult = () =>
                Promise.reject(Object.assign(new Error("no such file"), { name: "NotSupportedError" }));

            await expect(renderSoundtrack()).resolves.toBeUndefined();

            expect(pauseButton()).not.toBeInTheDocument();
        });
    });
});
