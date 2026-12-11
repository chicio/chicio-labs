import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import type { FakeGain, FakeOscillator, FakePanner } from "../test-utils/fake-audio-context";
import { writeRainSound } from "../state/rain-sound/rain-sound";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";
import { requestRainSound } from "../state/rain-sound/rain-sound-request";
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

const bodies = () => context().oscillators.filter((oscillator) => oscillator.type === "triangle");

const shimmers = () => context().oscillators.filter((oscillator) => oscillator.type === "sine");

const startOf = (oscillator: FakeOscillator) => oscillator.start.mock.calls[0][0] as number;

const frequencyOf = (oscillator: FakeOscillator) => oscillator.frequency.setValueAtTime.mock.calls[0][0] as number;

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

            const notes = bodies();
            expect(notes.length).toBeGreaterThan(0);
            notes.forEach((oscillator) => {
                expect(frequencyOf(oscillator)).toBeGreaterThanOrEqual(MIN_FREQUENCY);
                expect(frequencyOf(oscillator)).toBeLessThanOrEqual(MAX_FREQUENCY);
            });
        });

        it("routes every note through a panner into the voices bus, heard dry and through the echo", () => {
            hold();
            fall();

            advance(1);

            const [master, voices, out, feedback, wet] = context().gains;
            const [delay] = context().delays;
            const [tone] = context().filters;
            expect(voices.connected).toEqual([out, delay]);
            expect(delay.connected).toEqual([tone]);
            expect(tone.connected).toEqual([feedback, wet]);
            expect(feedback.connected).toEqual([delay]);
            expect(wet.connected).toEqual([out]);
            expect(out.connected).toEqual([master]);
            expect(context().panners.length).toBeGreaterThan(0);
            context().panners.forEach((panner) => {
                expect(panner.connected).toContain(voices);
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

            expect(bodies().length).toBeLessThanOrEqual(6 * 10 + 6);
        });

        it("keeps its notes in the right order and starts none in the past", () => {
            hold();
            fall();

            advance(3);

            const starts = context().oscillators.map(startOf);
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
        it("makes each note a soft bell: a triangle with a quieter sine an octave above, a quick attack and a decay", () => {
            hold();
            fall();

            const [body] = bodies();
            const [shimmer] = shimmers();
            const gain = body.connected[0] as unknown as FakeGain;
            const shimmerGain = shimmer.connected[0] as unknown as FakeGain;
            const panner = gain.connected[0] as unknown as FakePanner;
            const start = startOf(body);
            const peak = gain.gain.linearRampToValueAtTime.mock.calls[0][0] as number;

            expect(frequencyOf(shimmer)).toBeCloseTo(frequencyOf(body) * 2, 6);
            expect(startOf(shimmer)).toBe(start);
            expect(shimmerGain.gain.value).toBe(0.35);
            expect(shimmerGain.connected).toEqual([gain]);
            expect(body.frequency.setValueAtTime).toHaveBeenCalledWith(expect.any(Number), start);
            expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, start);
            expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(peak, expect.closeTo(start + 0.008, 6));
            expect(peak).toBeGreaterThan(0.22 * 0.7 - 1e-9);
            expect(peak).toBeLessThanOrEqual(0.22);
            expect(gain.gain.setTargetAtTime).toHaveBeenCalledWith(0.0001, expect.closeTo(start + 0.008, 6), 0.25);
            expect(body.stop.mock.calls[0][0]).toBeCloseTo(start + 1.3, 6);
            expect(shimmer.stop.mock.calls[0][0]).toBeCloseTo(start + 1.3, 6);
            expect(panner.connected).toContain(context().gains[1]);
        });

        it("lets go of a note's panner when its oscillator ends", () => {
            hold();
            fall();
            const [body] = bodies();
            const panner = (body.connected[0] as unknown as FakeGain).connected[0] as unknown as FakePanner;

            body.onended?.();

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
                const notes = bodies().map((oscillator) => [startOf(oscillator), frequencyOf(oscillator)]);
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

            const starts = context().oscillators.map(startOf);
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

        it("fades the dry notes and the echo's tail out together, and lets go of every node afterwards", () => {
            playingThen(() => writeRainSound(false));
            const [, voices, out, feedback] = context().gains;
            const nodes = [voices, out, feedback, context().delays[0], context().filters[0]];

            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            expect(feedback.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            expect(out.gain.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);
            expect(feedback.gain.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);

            nodes.forEach((node) => expect(node.disconnect).toHaveBeenCalled());
        });

        it("keeps every node connected until the fade has run", () => {
            hold();
            fall();
            advance(1);

            writeRainSound(false);

            const [, voices, out, feedback] = context().gains;
            const nodes = [voices, out, feedback, context().delays[0], context().filters[0]];
            nodes.forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());

            vi.advanceTimersByTime(400);

            nodes.forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());

            vi.advanceTimersByTime(1000);

            nodes.forEach((node) => expect(node.disconnect).toHaveBeenCalled());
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

    describe("the echo", () => {
        it("is three Steps long, with a feedback below 1 and a lowpass in its loop", () => {
            hold();
            fall({ stepRate: 10, density: 0, columns: 60 });

            const [delay] = context().delays;
            const [tone] = context().filters;
            const [, , , feedback, wet] = context().gains;
            expect(delay.delayTime.value).toBeCloseTo(0.3, 10);
            expect(tone.type).toBe("lowpass");
            expect(tone.frequency.value).toBe(2400);
            expect(feedback.gain.value).toBe(0.42);
            expect(feedback.gain.value).toBeLessThan(1);
            expect(wet.gain.value).toBe(0.55);
        });

        it.each([
            [60, 0.1],
            [1, 1],
            [Number.NaN, 0.3],
            [0, 1],
            [-5, 1],
            [1e9, 0.1],
        ])("is clamped to 0.1 to 1 second for a rain speed of %s", (stepRate, delay) => {
            hold();
            fall({ stepRate, density: 0, columns: 60 });

            expect(context().delays[0].delayTime.value).toBeCloseTo(delay, 10);
        });

        it("glides to the new length when the rain's speed changes, without stopping the Rain Sound", () => {
            let stepRate = 10;
            hold();
            cleanups.push(reportRainFalling(() => ({ stepRate, density: 0, columns: 60 })));
            advance(1);
            const [delay] = context().delays;
            const oscillators = context().oscillators.length;
            expect(delay.delayTime.setTargetAtTime).not.toHaveBeenCalled();

            stepRate = 20;
            advance(1);

            expect(delay.delayTime.setTargetAtTime).toHaveBeenCalledTimes(1);
            expect(delay.delayTime.setTargetAtTime).toHaveBeenCalledWith(0.15, expect.any(Number), expect.any(Number));
            expect(delay.delayTime.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);
            expect(context().delays).toHaveLength(1);
            expect(context().oscillators.length).toBeGreaterThan(oscillators);
            expect(context().gains[2].gain.setTargetAtTime).not.toHaveBeenCalled();
        });

        it("keeps the echo it has when the speed does not change", () => {
            hold();
            fall();

            advance(3);

            expect(context().delays[0].delayTime.setTargetAtTime).not.toHaveBeenCalled();
        });
    });

    describe("a page that requests it", () => {
        beforeEach(() => {
            writeRainSound(false);
        });

        it("plays without the switch, and never writes the switch or the Sound Preference", () => {
            hold();
            fall();
            cleanups.push(requestRainSound().release);

            advance(2);

            expect(bodies().length).toBeGreaterThan(0);
            expect(localStorage.getItem("fabrizioduroni_rain-sound")).toBe("off");
            expect(localStorage.getItem("fabrizioduroni_sound")).toBeNull();
        });

        it.each<SoundLevel>(["off", "effects"])("does not start on its own at %s", (level) => {
            writeSound(level);
            hold();
            fall();
            cleanups.push(requestRainSound().release);

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it.each<SoundLevel>(["off", "effects"])("plays at %s once the request is an explicit Play", (level) => {
            writeSound(level);
            hold();
            fall();
            const request = requestRainSound();
            cleanups.push(request.release);

            request.setMode("any-level");
            advance(2);

            expect(bodies().length).toBeGreaterThan(0);
        });

        it("plays the moment it is requested, and stops the moment it is released", () => {
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            const request = requestRainSound();
            advance(1);
            expect(bodies().length).toBeGreaterThan(0);

            request.release();
            const before = bodies().length;
            advance(3);
            expect(bodies()).toHaveLength(before);
        });

        it("keeps playing, on the same chain, when the request goes from auto to an explicit Play", () => {
            hold();
            fall();
            const request = requestRainSound();
            cleanups.push(request.release);
            advance(1);

            request.setMode("any-level");
            advance(1);

            expect(context().delays).toHaveLength(1);
            expect(context().gains[2].gain.setTargetAtTime).not.toHaveBeenCalled();
        });

        it("goes quiet on Pause, even with the switch on, and plays again on Play", () => {
            writeRainSound(true);
            hold();
            fall();
            const request = requestRainSound();
            cleanups.push(request.release);
            advance(1);

            request.setMode("paused");
            const paused = bodies().length;
            advance(3);
            expect(bodies()).toHaveLength(paused);

            request.setMode("any-level");
            advance(2);
            expect(bodies().length).toBeGreaterThan(paused);
        });

        it("keeps playing from the switch when the request is released, if the switch is on", () => {
            writeRainSound(true);
            hold();
            fall();
            const request = requestRainSound();
            advance(1);

            request.release();
            const before = bodies().length;
            advance(2);

            expect(bodies().length).toBeGreaterThan(before);
        });

        it("stays silent while silence is asked for, explicit Play included", () => {
            cleanups.push(requestRainSoundSilence());
            hold();
            fall();
            const request = requestRainSound();
            cleanups.push(request.release);
            request.setMode("any-level");

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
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
