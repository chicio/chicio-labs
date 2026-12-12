import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import type { FakeGain } from "../test-utils/fake-audio-context";
import { writeSound } from "../state/sound/sound";
import { stubUserActivation } from "../test-utils/user-activation";
import { getAudioEngine, getEarlyAudioEngine, resetAudioEngine } from "./audio-engine";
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

        it("plays at on", () => {
            writeSound("on");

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

    describe("how each sound is shaped", () => {
        it("gives the boot beep two square tones, the second 0.12 s after the first, each ending a little after its release", () => {
            playTerminalSound("boot");
            const [first, second] = context().oscillators;

            expect([first.type, second.type]).toEqual(["square", "square"]);
            expect(first.start).toHaveBeenCalledWith(0);
            expect(first.stop.mock.calls[0][0]).toBeCloseTo(0.11, 6);
            expect(second.start.mock.calls[0][0]).toBeCloseTo(0.12, 6);
            expect(second.stop.mock.calls[0][0]).toBeCloseTo(0.3, 6);
        });

        it("starts every tone at the context's clock, not at zero", () => {
            vi.stubGlobal(
                "AudioContext",
                class extends FakeAudioContext {
                    currentTime = 42;
                },
            );

            playTerminalSound("boot");

            const [first, second] = context().oscillators;
            expect(first.start.mock.calls[0][0]).toBeCloseTo(42, 6);
            expect(second.start.mock.calls[0][0]).toBeCloseTo(42.12, 6);
        });

        it("makes a key click a square tone sliding from 2200 Hz to 1400 Hz", () => {
            playTerminalSound("key");

            const [oscillator] = context().oscillators;
            expect(oscillator.type).toBe("square");
            expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(2200, 0);
            expect(oscillator.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
                1400,
                expect.closeTo(0.03, 6),
            );
        });

        it("makes Enter a triangle tone falling from 520 Hz to 180 Hz", () => {
            playTerminalSound("enter");

            const [oscillator] = context().oscillators;
            expect(oscillator.type).toBe("triangle");
            expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(520, 0);
            expect(oscillator.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
                180,
                expect.closeTo(0.14, 6),
            );
        });

        it("shapes each tone's loudness: silent, a quick attack to its peak, then a fade to silent", () => {
            playTerminalSound("key");

            const gain = context().oscillators[0].connected[0] as unknown as FakeGain;
            expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 0);
            expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.07, expect.closeTo(0.004, 6));
            expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, expect.closeTo(0.03, 6));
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

    describe("before the page's first gesture", () => {
        let userActivation: ReturnType<typeof stubUserActivation>;

        beforeEach(() => {
            userActivation = stubUserActivation(false);
        });

        afterEach(() => {
            userActivation.restore();
        });

        it.each(sounds)("is silent for %s even when the music already made a running engine early", (sound) => {
            expect(getEarlyAudioEngine()).not.toBeNull();

            playTerminalSound(sound);

            expect(context().oscillators).toHaveLength(0);
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("plays from the same engine once the page has had its gesture, with no second context", () => {
            getEarlyAudioEngine();
            userActivation.activate();

            playTerminalSound("key");

            expect(context().oscillators).toHaveLength(1);
            expect(FakeAudioContext.instances).toHaveLength(1);
        });
    });

    describe("a context that cannot play", () => {
        it.each(sounds)("is silent for %s in a browser without Web Audio", (sound) => {
            vi.stubGlobal("AudioContext", undefined);

            expect(() => playTerminalSound(sound)).not.toThrow();
        });

        it("is silent, and does not even try to resume, in a state that is neither running nor suspended", () => {
            FakeAudioContext.initialState = "interrupted";

            playTerminalSound("key");

            expect(context().resume).not.toHaveBeenCalled();
            expect(context().oscillators).toHaveLength(0);
        });

        it("stays silent when resume succeeds but the context is still not running", async () => {
            FakeAudioContext.initialState = "suspended";
            getAudioEngine();
            context().resume.mockImplementation(() => Promise.resolve());

            playTerminalSound("key");
            await Promise.resolve();
            await Promise.resolve();

            expect(context().oscillators).toHaveLength(0);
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
