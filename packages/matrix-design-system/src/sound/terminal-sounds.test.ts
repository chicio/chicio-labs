import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { writeSound } from "../state/sound/sound";
import type { SoundLevel } from "../state/sound/sound";
import { getAudioEngine, resetAudioEngine } from "./audio-engine";
import { playTerminalSound } from "./terminal-sounds";
import type { TerminalSound } from "./terminal-sounds";

const sounds: TerminalSound[] = ["boot", "key", "enter"];

const context = () => FakeAudioContext.instances[0];

describe("playTerminalSound", () => {
    beforeEach(() => {
        localStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        vi.stubGlobal("AudioContext", FakeAudioContext);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    describe("the Sound Preference", () => {
        it.each(sounds)("never plays %s at off, and never even opens an audio context", (sound) => {
            writeSound("off");

            playTerminalSound(sound);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it.each<SoundLevel>(["effects", "effects-and-music"])("plays at %s", (level) => {
            writeSound(level);

            playTerminalSound("key");

            expect(context().oscillators).toHaveLength(1);
        });

        it("plays when nothing has been chosen, the default being on", () => {
            playTerminalSound("key");

            expect(context().oscillators).toHaveLength(1);
        });

        it("stops playing the moment the visitor turns sound off", () => {
            playTerminalSound("key");
            writeSound("off");

            playTerminalSound("key");

            expect(context().oscillators).toHaveLength(1);
        });
    });

    describe("what each sound is", () => {
        it("makes the boot beep two rising tones", () => {
            playTerminalSound("boot");

            const frequencies = context().oscillators.map(
                (oscillator) => oscillator.frequency.setValueAtTime.mock.calls[0][0],
            );
            expect(frequencies).toEqual([660, 990]);
        });

        it("makes a key click one very short tone", () => {
            playTerminalSound("key");

            const [oscillator] = context().oscillators;
            expect(context().oscillators).toHaveLength(1);
            expect(oscillator.stop.mock.calls[0][0]).toBeLessThan(0.1);
        });

        it("makes Enter a different, lower sound than a key click", () => {
            playTerminalSound("key");
            playTerminalSound("enter");

            const [key, enter] = context().oscillators;
            expect(enter.type).not.toBe(key.type);
            expect(enter.frequency.setValueAtTime.mock.calls[0][0]).toBeLessThan(
                key.frequency.setValueAtTime.mock.calls[0][0],
            );
        });

        it.each(sounds)("routes %s through the master gain and starts it now", (sound) => {
            playTerminalSound(sound);

            const [master] = context().gains;
            const [oscillator] = context().oscillators;
            const toneGain = oscillator.connected[0];
            expect(toneGain.connected).toContain(master);
            expect(oscillator.start).toHaveBeenCalledWith(0);
        });

        it("releases a tone's gain node when its oscillator ends", () => {
            playTerminalSound("key");
            const [oscillator] = context().oscillators;

            oscillator.onended?.();

            expect(oscillator.connected[0].disconnect).toHaveBeenCalled();
        });
    });

    describe("a context that cannot play", () => {
        it.each(sounds)("is silent for %s in a browser without Web Audio", (sound) => {
            vi.stubGlobal("AudioContext", undefined);

            expect(() => playTerminalSound(sound)).not.toThrow();
        });

        it("is silent when a closed context is all there is", () => {
            playTerminalSound("key");
            context().state = "closed";

            playTerminalSound("key");

            expect(context().oscillators).toHaveLength(1);
        });

        it("does not throw when the context fails to make a tone", () => {
            playTerminalSound("key");
            context().createOscillator = () => {
                throw new Error("boom");
            };

            expect(() => playTerminalSound("enter")).not.toThrow();
        });

        it("does not play while suspended and refusing to resume, and never throws", async () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;

            expect(() => playTerminalSound("key")).not.toThrow();
            await Promise.resolve();
            await Promise.resolve();

            expect(context().oscillators).toHaveLength(0);
        });

        it("plays once a suspended context resumes straight away", async () => {
            FakeAudioContext.initialState = "suspended";

            playTerminalSound("key");
            await Promise.resolve();
            await Promise.resolve();

            expect(context().resume).toHaveBeenCalled();
            expect(context().oscillators).toHaveLength(1);
        });

        it("drops a sound that could only be heard long after its keystroke", async () => {
            vi.useFakeTimers();
            FakeAudioContext.initialState = "suspended";
            getAudioEngine();
            let finishResume = () => {};
            context().resume.mockImplementation(
                () =>
                    new Promise<void>((resolve) => {
                        finishResume = () => {
                            context().state = "running";
                            resolve();
                        };
                    }),
            );

            playTerminalSound("key");
            vi.advanceTimersByTime(1000);
            finishResume();
            await Promise.resolve();
            await Promise.resolve();

            expect(context().oscillators).toHaveLength(0);
        });

        it("plays a sound whose resume finishes quickly", async () => {
            vi.useFakeTimers();
            FakeAudioContext.initialState = "suspended";
            getAudioEngine();
            let finishResume = () => {};
            context().resume.mockImplementation(
                () =>
                    new Promise<void>((resolve) => {
                        finishResume = () => {
                            context().state = "running";
                            resolve();
                        };
                    }),
            );

            playTerminalSound("key");
            vi.advanceTimersByTime(100);
            finishResume();
            await Promise.resolve();
            await Promise.resolve();

            expect(context().oscillators).toHaveLength(1);
        });

        it("does not throw when resume throws", () => {
            FakeAudioContext.initialState = "suspended";
            playTerminalSound("key");
            context().resume.mockImplementation(() => {
                throw new Error("boom");
            });

            expect(() => playTerminalSound("key")).not.toThrow();
        });
    });
});
