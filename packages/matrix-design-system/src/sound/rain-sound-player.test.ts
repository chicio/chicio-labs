import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import type { FakeGain, FakePanner } from "../test-utils/fake-audio-context";
import { writeRainSound } from "../state/rain-sound/rain-sound";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";
import { requestRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { writeSound } from "../state/sound/sound";
import type { SoundLevel } from "../state/sound/sound";
import { resetAudioEngine } from "./audio-engine";
import { MAX_FREQUENCY, MIN_FREQUENCY } from "./rain-notes";
import { acquireRainSoundPlayer } from "./rain-sound-player";

const busiestRain = { stepRate: 20, density: 0, columns: 60 };

const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
};

const context = () => FakeAudioContext.instances[0];

const advance = (seconds: number) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.2) {
        const ctx = context();

        if (ctx !== undefined) {
            ctx.currentTime += 0.2;
        }

        vi.advanceTimersByTime(200);
    }
};

describe("acquireRainSoundPlayer", () => {
    const cleanups: Array<() => void> = [];

    const hold = () => {
        const release = acquireRainSoundPlayer();
        cleanups.push(release);

        return release;
    };

    const fall = (rain = busiestRain) => {
        const release = reportRainFalling(() => rain);
        cleanups.push(release);

        return release;
    };

    beforeEach(() => {
        localStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.useFakeTimers();
        setHidden(false);
        writeRainSound(true);
    });

    afterEach(() => {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("when it plays", () => {
        it("plays notes of the falling rain once everything is in place", () => {
            hold();
            fall();

            advance(2);

            const notes = context().oscillators;
            expect(notes.length).toBeGreaterThan(0);
            notes.forEach((oscillator) => {
                const frequency = oscillator.frequency.setValueAtTime.mock.calls[0][0];
                expect(frequency).toBeGreaterThanOrEqual(MIN_FREQUENCY);
                expect(frequency).toBeLessThanOrEqual(MAX_FREQUENCY);
            });
        });

        it("routes every note through a panner into one bus into the master gain", () => {
            hold();
            fall();

            advance(1);

            const [master, bus] = context().gains;
            expect(context().gains.filter((gain) => gain.connected.includes(master))).toEqual([bus]);
            expect(context().panners.length).toBeGreaterThan(0);
            context().panners.forEach((panner) => {
                expect(panner.connected).toContain(bus);
                expect(panner.pan.value).toBeGreaterThanOrEqual(-1);
                expect(panner.pan.value).toBeLessThanOrEqual(1);
            });
        });

        it("starts when the rain starts to fall after the player is held", () => {
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            fall();
            advance(1);

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("starts when the switch is turned on", () => {
            writeRainSound(false);
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            writeRainSound(true);
            advance(1);

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("starts when the Sound Preference rises to effects and music", () => {
            writeSound("effects");
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            writeSound("effects-and-music");
            advance(1);

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("starts when silence is released", () => {
            const release = requestRainSoundSilence();
            cleanups.push(release);
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            release();
            advance(1);

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("starts when the tab becomes visible", () => {
            setHidden(true);
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            setHidden(false);
            advance(1);

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("plays no more notes per second than the cap, however busy the rain", () => {
            hold();
            fall({ stepRate: 60, density: 0, columns: 500 });

            advance(10);

            expect(context().oscillators.length).toBeLessThanOrEqual(6 * 10 + 6);
        });

        it("keeps its notes in the right order and starts none in the past", () => {
            hold();
            fall();

            advance(3);

            const starts = context().oscillators.map((oscillator) => oscillator.start.mock.calls[0][0]);
            expect([...starts].sort((a, b) => a - b)).toEqual(starts);
            expect(starts.every((start) => start >= 0)).toBe(true);
        });

        it("follows the rain's current Columns without being told again", () => {
            let columns = 5;
            hold();
            cleanups.push(reportRainFalling(() => ({ stepRate: 20, density: 0, columns })));

            advance(2);
            const narrow = Math.max(...context().panners.map((panner) => Math.abs(panner.pan.value)));

            columns = 500;
            advance(4);
            const wide = Math.max(...context().panners.map((panner) => Math.abs(panner.pan.value)));

            expect(wide).toBeGreaterThan(narrow);
        });
    });

    describe("how a note is made", () => {
        it("makes each note a sine tone with a quick attack and a fade, panned and routed into the bus", () => {
            hold();
            fall();

            const [oscillator] = context().oscillators;
            const gain = oscillator.connected[0] as unknown as FakeGain;
            const panner = gain.connected[0] as unknown as FakePanner;
            const start = oscillator.start.mock.calls[0][0] as number;
            const peak = gain.gain.linearRampToValueAtTime.mock.calls[0][0] as number;

            expect(oscillator.type).toBe("sine");
            expect(oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(expect.any(Number), start);
            expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, start);
            expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(peak, expect.closeTo(start + 0.01, 6));
            expect(peak).toBeGreaterThan(0);
            expect(peak).toBeLessThanOrEqual(0.05);
            expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(
                0.0001,
                expect.closeTo(start + 0.45, 6),
            );
            expect(oscillator.stop.mock.calls[0][0]).toBeCloseTo(start + 0.46, 6);
            expect(panner.connected).toContain(context().gains[1]);
        });

        it("lets go of a note's panner when its oscillator ends", () => {
            hold();
            fall();
            const [oscillator] = context().oscillators;
            const panner = (oscillator.connected[0] as unknown as FakeGain).connected[0] as unknown as FakePanner;

            oscillator.onended?.();

            expect(panner.disconnect).toHaveBeenCalled();
        });

        it("makes its first notes straight away, without waiting for the next tick", () => {
            hold();
            fall();

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("plays straight away when the rain is already falling and the switch already on as it is held", () => {
            fall();
            hold();

            expect(context().oscillators.length).toBeGreaterThan(0);
        });

        it("seeds its notes from chance: a different draw gives a different rain", () => {
            const play = (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => ({ stepRate: 20, density: 0.5, columns: 60 }));
                advance(3);
                const notes = context().oscillators.map((oscillator) => [
                    oscillator.start.mock.calls[0][0],
                    oscillator.frequency.setValueAtTime.mock.calls[0][0],
                ]);
                releaseRain();
                release();
                vi.restoreAllMocks();

                return notes;
            };

            expect(play(0.1).length).toBeGreaterThan(0);
            expect(play(0.1)).toEqual(play(0.1));
            expect(play(0.1)).not.toEqual(play(0.9));
        });
    });

    describe("when it must not play", () => {
        it.each<SoundLevel>(["off", "effects"])("never plays at %s", (level) => {
            writeSound(level);
            hold();
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays with its switch off, and never even opens an audio context", () => {
            writeRainSound(false);
            hold();
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays while the tab is hidden", () => {
            setHidden(true);
            hold();
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays with no rain falling", () => {
            hold();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays while silence has been asked for", () => {
            cleanups.push(requestRainSoundSilence());
            hold();
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays before it is held at all", () => {
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("waits for the visitor's first gesture, then plays only fresh notes", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();

            advance(3);
            expect(context().oscillators).toHaveLength(0);

            context().state = "running";
            context().currentTime = 50;
            vi.advanceTimersByTime(200);

            const starts = context().oscillators.map((oscillator) => oscillator.start.mock.calls[0][0]);
            expect(starts.length).toBeGreaterThan(0);
            expect(starts.every((start) => start >= 50)).toBe(true);
        });

        it("is silent in a browser without Web Audio, and never throws", () => {
            vi.stubGlobal("AudioContext", undefined);
            hold();

            expect(() => {
                fall();
                vi.advanceTimersByTime(2000);
            }).not.toThrow();
        });

        it("keeps going after a note that cannot be made", () => {
            hold();
            fall();
            advance(1);
            const created = context().oscillators.length;
            context().createOscillator = () => {
                throw new Error("boom");
            };

            expect(() => advance(2)).not.toThrow();
            expect(context().oscillators).toHaveLength(created);
        });

        it("does not throw when it cannot make its bus", () => {
            FakeAudioContext.initialState = "running";
            hold();
            const original = FakeAudioContext.prototype.createGain;
            FakeAudioContext.prototype.createGain = function (this: FakeAudioContext) {
                if (this.gains.length >= 1) {
                    throw new Error("boom");
                }

                return original.call(this);
            };

            try {
                expect(() => fall()).not.toThrow();
                expect(() => advance(1)).not.toThrow();
            } finally {
                FakeAudioContext.prototype.createGain = original;
            }
        });
    });

    describe("when it stops", () => {
        const playingThen = (stop: () => void) => {
            hold();
            fall();
            advance(1);
            expect(context().oscillators.length).toBeGreaterThan(0);

            stop();
            const before = context().oscillators.length;
            advance(3);

            return { before, after: context().oscillators.length };
        };

        it("stops when its switch is turned off", () => {
            const { before, after } = playingThen(() => writeRainSound(false));

            expect(after).toBe(before);
        });

        it.each<SoundLevel>(["off", "effects"])("stops when the Sound Preference drops to %s", (level) => {
            const { before, after } = playingThen(() => writeSound(level));

            expect(after).toBe(before);
        });

        it("stops when the tab is hidden", () => {
            const { before, after } = playingThen(() => setHidden(true));

            expect(after).toBe(before);
        });

        it("stops when the rain stops falling", () => {
            hold();
            const release = fall();
            advance(1);
            release();
            const before = context().oscillators.length;

            advance(3);

            expect(context().oscillators).toHaveLength(before);
        });

        it("stops when silence is requested", () => {
            const { before, after } = playingThen(() => cleanups.push(requestRainSoundSilence()));

            expect(after).toBe(before);
        });

        it("fades out what is already scheduled and lets go of its bus", () => {
            playingThen(() => writeRainSound(false));
            const bus = context().gains[1];

            expect(bus.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            vi.advanceTimersByTime(2000);
            expect(bus.disconnect).toHaveBeenCalled();
        });

        it("plays again when the condition that stopped it ends", () => {
            hold();
            fall();
            advance(1);
            writeRainSound(false);
            advance(1);
            const stopped = context().oscillators.length;

            writeRainSound(true);
            advance(2);

            expect(context().oscillators.length).toBeGreaterThan(stopped);
        });
    });

    describe("one player for the whole page", () => {
        it("makes a single bus however many instances hold it", () => {
            hold();
            hold();
            hold();
            fall();

            advance(1);

            const [master] = context().gains;
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().gains.filter((gain) => gain.connected.includes(master))).toHaveLength(1);
        });

        it("keeps playing until the last holder lets go", () => {
            const first = hold();
            const second = hold();
            fall();
            advance(1);

            first();
            advance(1);
            const whileHeld = context().oscillators.length;
            advance(1);
            expect(context().oscillators.length).toBeGreaterThan(whileHeld);

            second();
            const stopped = context().oscillators.length;
            advance(3);
            expect(context().oscillators).toHaveLength(stopped);
        });

        it("never takes another holder away when a release is called twice", () => {
            const first = hold();
            hold();
            fall();
            advance(1);

            first();
            first();
            const before = context().oscillators.length;
            advance(2);

            expect(context().oscillators.length).toBeGreaterThan(before);
        });

        it.each([
            ["the Rain Sound switch", () => writeRainSound(true)],
            ["the Sound Preference", () => writeSound("effects-and-music")],
            ["the tab's visibility", () => setHidden(false)],
            ["a silence request", () => requestRainSoundSilence()()],
        ])("stops listening to %s once the last holder lets go", (_, change) => {
            const release = hold();
            release();

            fall();
            change();
            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("does not start a second bus when something changes while it is already playing", () => {
            hold();
            fall();
            advance(1);

            writeSound("effects-and-music");
            writeRainSound(true);
            setHidden(false);
            advance(1);

            const [master] = context().gains;
            expect(context().gains.filter((gain) => gain.connected.includes(master))).toHaveLength(1);
        });

        it("stops its timer for good when it stops, however long it is left", () => {
            hold();
            fall();
            advance(1);

            writeRainSound(false);

            expect(vi.getTimerCount()).toBe(1);
        });
    });
});
