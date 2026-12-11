import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { stubUserActivation } from "../test-utils/user-activation";
import type {
    FakeBiquadFilter as FakeBand,
    FakeBufferSource,
    FakeGain,
    FakePanner,
} from "../test-utils/fake-audio-context";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";
import { requestRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { writeSound } from "../state/sound/sound";
import { resetAudioEngine } from "./audio-engine";
import { acquireRainSoundPlayer } from "./rain-sound-player";

const classic = { stepRate: 10, density: 0.95, columns: 60 };
const overload = { stepRate: 28, density: 0.82, columns: 60 };

const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
};

const context = () => FakeAudioContext.instances[0];

const dropSources = () => context().sources.filter((source) => source.start.mock.calls[0]?.length === 3);

const bedSources = () => context().sources.filter((source) => source.loop);

const startOf = (source: FakeBufferSource) => source.start.mock.calls[0][0] as number;

const advance = (seconds: number) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) {
        const ctx = context();

        if (ctx !== undefined) {
            ctx.currentTime += 0.1;
        }

        vi.advanceTimersByTime(100);
    }
};

describe("acquireRainSoundPlayer", () => {
    const cleanups: Array<() => void> = [];

    const hold = () => {
        const release = acquireRainSoundPlayer();
        cleanups.push(release);

        return release;
    };

    const fall = (rain: { stepRate: number; density: number; columns: number } = classic) => {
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
    });

    afterEach(() => {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("when it plays", () => {
        it("plays the bed and the drops of falling rain, with nothing chosen, on any page", () => {
            hold();
            fall();

            advance(2);

            expect(bedSources()).toHaveLength(2);
            expect(dropSources().length).toBeGreaterThan(0);
        });

        it("makes its first sounds straight away, without waiting for the next tick", () => {
            hold();
            fall();

            expect(bedSources()).toHaveLength(2);
            expect(dropSources().length).toBeGreaterThan(0);
        });

        it("plays straight away when the rain is already falling as it is held", () => {
            fall();
            hold();

            expect(bedSources()).toHaveLength(2);
        });

        it("starts when the rain starts to fall after the player is held", () => {
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            fall();
            advance(1);

            expect(bedSources()).toHaveLength(2);
        });

        it("starts when the Sound Preference is turned on", () => {
            writeSound("off");
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            writeSound("on");
            advance(1);

            expect(bedSources()).toHaveLength(2);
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

            expect(bedSources()).toHaveLength(2);
        });

        it("starts when the tab becomes visible", () => {
            setHidden(true);
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            setHidden(false);
            advance(1);

            expect(bedSources()).toHaveLength(2);
        });

        it("plays the same noise buffer for the bed and the drops, made once for the page", () => {
            hold();
            const release = fall();
            advance(1);
            release();
            fall();
            advance(2);

            expect(context().buffers).toHaveLength(1);
            expect(context().sources.every((source) => source.buffer === context().buffers[0])).toBe(true);
        });

        it.each([
            ["Classic", classic, 0.12 + 0.33 * 0.28],
            ["Overload", overload, 0.12 + 0.33],
        ])("starts the bed at the intensity of the rain that is falling: %s", (_, rain, hiss) => {
            hold();
            fall(rain);

            const [, , , hissLevel] = context().gains;
            expect(hissLevel.gain.value).toBeCloseTo(hiss, 10);
        });

        it("keeps its drops in order and starts none in the past", () => {
            hold();
            fall();

            advance(3);

            const starts = dropSources().map(startOf);
            expect([...starts].sort((a, b) => a - b)).toEqual(starts);
            expect(starts.every((start) => start >= 0)).toBe(true);
        });

        it("rains harder, with more drops, in a downpour than in a shower", () => {
            const dropsIn = (rain: typeof classic) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => rain);
                advance(5);
                const count = dropSources().length;
                releaseRain();
                release();

                return count;
            };

            expect(dropsIn(overload)).toBeGreaterThan(dropsIn(classic));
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
            expect(wide).toBeLessThanOrEqual(0.9);
        });

        it("seeds its drops from chance: a different draw gives a different rain", () => {
            const play = (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => ({ stepRate: 20, density: 0.5, columns: 60 }));
                advance(3);
                const drops = dropSources().map((source) => [startOf(source), source.start.mock.calls[0][1]]);
                releaseRain();
                release();
                vi.restoreAllMocks();

                return drops;
            };

            expect(play(0.1).length).toBeGreaterThan(0);
            expect(play(0.1)).toEqual(play(0.1));
            expect(play(0.1)).not.toEqual(play(0.9));
        });
    });

    describe("when it changes with the rain", () => {
        it("glides the bed to the new intensity without stopping, restarting or opening a second chain", () => {
            let rain = classic;
            hold();
            cleanups.push(reportRainFalling(() => rain));
            advance(1);
            const [, , , hissLevel] = context().gains;
            const nodes = context().gains.length;
            const sources = bedSources();
            expect(hissLevel.gain.setTargetAtTime).not.toHaveBeenCalled();

            rain = overload;
            advance(1);

            expect(hissLevel.gain.setTargetAtTime).toHaveBeenCalledTimes(1);
            const [target, , timeConstant] = hissLevel.gain.setTargetAtTime.mock.calls[0];
            expect(target).toBeGreaterThan(0.12 + 0.33 * 0.2);
            expect(timeConstant).toBeGreaterThan(0);
            expect(
                context().filters.filter((filter) => filter.frequency.setTargetAtTime.mock.calls.length > 0),
            ).toHaveLength(1);
            expect(bedSources()).toEqual(sources);
            expect(sources.every((source) => source.stop.mock.calls.length === 0)).toBe(true);
            expect(context().gains.length).toBeGreaterThanOrEqual(nodes);
            expect(dropSources().length).toBeGreaterThan(0);
        });

        it("keeps the bed as it is while the rain does not change", () => {
            hold();
            fall();

            advance(3);

            const [, , , hissLevel] = context().gains;
            expect(hissLevel.gain.setTargetAtTime).not.toHaveBeenCalled();
        });
    });

    describe("when it must not play", () => {
        it("never plays at off, and never even opens an audio context", () => {
            writeSound("off");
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

        it("waits for the visitor's first gesture, then plays only fresh drops", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();

            advance(3);
            expect(dropSources()).toHaveLength(0);

            context().state = "running";
            context().currentTime = 50;
            vi.advanceTimersByTime(100);

            const starts = dropSources().map(startOf);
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

        it("keeps going after a drop that cannot be made", () => {
            hold();
            fall();
            advance(1);
            const created = context().sources.length;
            context().createBufferSource = () => {
                throw new Error("boom");
            };

            expect(() => advance(2)).not.toThrow();
            expect(context().sources).toHaveLength(created);
        });

        it("does not throw when it cannot make its chain", () => {
            hold();
            const original = FakeAudioContext.prototype.createGain;
            FakeAudioContext.prototype.createGain = () => {
                throw new Error("boom");
            };

            try {
                expect(() => fall()).not.toThrow();
                expect(() => advance(1)).not.toThrow();
            } finally {
                FakeAudioContext.prototype.createGain = original;
            }
        });
    });

    describe("before the visitor's first gesture", () => {
        let userActivation: ReturnType<typeof stubUserActivation>;

        const gesture = (type = "click") => {
            userActivation.activate();
            window.dispatchEvent(new Event(type));
        };

        beforeEach(() => {
            userActivation = stubUserActivation(false);
        });

        afterEach(() => {
            userActivation.restore();
        });

        it("makes no audio context, no noise buffer and no timer for rain that falls at on", () => {
            hold();
            fall();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it.each(["keydown", "click", "pointerup", "touchend"])(
            "starts on the first %s, with no second gesture",
            (type) => {
                hold();
                fall();

                gesture(type);
                vi.advanceTimersByTime(0);
                advance(1);

                expect(FakeAudioContext.instances).toHaveLength(1);
                expect(bedSources()).toHaveLength(2);
                expect(dropSources().length).toBeGreaterThan(0);
            },
        );

        it("creates and resumes the context inside the gesture, and builds nothing until after it", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();
            const seen: Array<{ contexts: number; resumed: boolean; buffers: number; sources: number }> = [];
            window.addEventListener("click", () => {
                seen.push({
                    contexts: FakeAudioContext.instances.length,
                    resumed: FakeAudioContext.instances[0]?.resume.mock.calls.length > 0,
                    buffers: FakeAudioContext.instances[0]?.buffers.length,
                    sources: FakeAudioContext.instances[0]?.sources.length,
                });
            });

            gesture("click");

            expect(seen).toEqual([{ contexts: 1, resumed: true, buffers: 0, sources: 0 }]);
            expect(context().buffers).toHaveLength(0);
            expect(context().sources).toHaveLength(0);

            vi.advanceTimersByTime(0);

            expect(context().buffers).toHaveLength(1);
            expect(bedSources()).toHaveLength(2);
        });

        it("builds nothing if the Sound Preference is turned off before the task after the gesture runs", () => {
            hold();
            fall();

            gesture();
            writeSound("off");
            advance(1);

            expect(context().buffers).toHaveLength(0);
            expect(context().sources).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("drops the task after the gesture as soon as the Sound Preference is turned off", () => {
            hold();
            fall();

            gesture();
            writeSound("off");

            expect(vi.getTimerCount()).toBe(0);
        });

        it("drops the task after the gesture when the player stops, and builds nothing afterwards", () => {
            const release = hold();
            fall();

            gesture();
            release();

            expect(vi.getTimerCount()).toBe(0);
            advance(1);
            expect(context().sources).toHaveLength(0);
            expect(context().buffers).toHaveLength(0);
        });

        it("builds nothing if the Sound Preference is found off when the task runs, even with no event to say so", () => {
            hold();
            fall();

            gesture();
            localStorage.setItem("fabrizioduroni_sound", "off");
            advance(1);

            expect(context().sources).toHaveLength(0);
        });

        it("builds nothing if the rain stops in between, and builds it when the rain falls again", () => {
            hold();
            const release = fall();

            gesture();
            release();
            advance(1);
            expect(context().sources).toHaveLength(0);

            fall();
            advance(1);
            expect(bedSources()).toHaveLength(2);
        });

        it("builds the chain once when something else asks for the sound before the task runs", () => {
            hold();
            fall();

            gesture();
            fall();
            expect(context().sources).toHaveLength(0);
            advance(1);

            expect(bedSources()).toHaveLength(2);
            expect(context().buffers).toHaveLength(1);
        });

        it("starts straight away when the engine already exists", () => {
            userActivation.activate();
            hold();
            fall();

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(bedSources()).toHaveLength(2);
        });

        it("builds one chain only when the page is activated with no event and another rain then falls while it waits", () => {
            hold();
            fall();

            userActivation.activate();
            fall();
            expect(bedSources()).toHaveLength(2);

            window.dispatchEvent(new Event("click"));
            vi.advanceTimersByTime(0);

            expect(bedSources()).toHaveLength(2);
            expect(context().buffers).toHaveLength(1);

            writeSound("off");
            const scheduled = context().sources.length;
            advance(2);
            expect(context().sources).toHaveLength(scheduled);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("keeps waiting through a key that is not an activation, such as Escape", () => {
            hold();
            fall();

            window.dispatchEvent(new Event("keydown"));
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            gesture("click");
            advance(1);

            expect(bedSources()).toHaveLength(2);
        });

        it("ignores events that are not activations", () => {
            hold();
            fall();
            userActivation.activate();

            window.dispatchEvent(new Event("pointermove"));
            window.dispatchEvent(new Event("pointerdown"));
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        describe("its waiting listeners", () => {
            const waitingListeners = () => {
                const added = vi.spyOn(window, "addEventListener");
                const removed = vi.spyOn(window, "removeEventListener");

                return {
                    added: () =>
                        added.mock.calls.filter(([type]) =>
                            ["keydown", "click", "pointerup", "touchend"].includes(type),
                        ),
                    removed: () => removed.mock.calls.map(([, listener]) => listener),
                };
            };

            it("are all removed once it starts", () => {
                const spies = waitingListeners();
                hold();
                fall();
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                gesture();
                vi.advanceTimersByTime(0);

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
            });

            it("are all removed when the player stops, and a gesture afterwards does nothing", () => {
                const spies = waitingListeners();
                const release = hold();
                fall();
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                release();

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
                gesture();
                advance(1);
                expect(FakeAudioContext.instances).toHaveLength(0);
            });

            it("are all removed when the Sound Preference is turned off", () => {
                const spies = waitingListeners();
                hold();
                fall();
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                writeSound("off");

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
            });

            it("are added once, however often the player is asked again", () => {
                const spies = waitingListeners();
                hold();
                fall();
                fall();
                fall();

                expect(spies.added()).toHaveLength(4);
            });
        });
    });

    describe("when it stops", () => {
        const playingThen = (stop: () => void) => {
            hold();
            fall();
            advance(1);
            expect(dropSources().length).toBeGreaterThan(0);

            stop();
            const before = context().sources.length;
            advance(3);

            return { before, after: context().sources.length };
        };

        it("stops when the Sound Preference is turned off", () => {
            const { before, after } = playingThen(() => writeSound("off"));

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
            const before = context().sources.length;

            advance(3);

            expect(context().sources).toHaveLength(before);
        });

        it("stops when silence is requested", () => {
            const { before, after } = playingThen(() => cleanups.push(requestRainSoundSilence()));

            expect(after).toBe(before);
        });

        it("fades the output out, then stops and disconnects every node", () => {
            hold();
            fall();
            advance(1);
            const out = context().gains[1] as FakeGain;
            const nodes = [
                ...context().gains.slice(1, 6),
                ...context().filters.slice(0, 3),
                ...context().oscillators,
                ...bedSources(),
            ];

            writeSound("off");

            expect(out.gain.cancelScheduledValues).toHaveBeenCalled();
            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            expect(out.gain.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);
            nodes.forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());
            bedSources().forEach((source) => expect(source.stop).not.toHaveBeenCalled());

            vi.advanceTimersByTime(400);
            bedSources().forEach((source) => expect(source.stop).not.toHaveBeenCalled());

            vi.advanceTimersByTime(1000);

            nodes.forEach((node) => expect(node.disconnect).toHaveBeenCalled());
            bedSources().forEach((source) => expect(source.stop).toHaveBeenCalled());
            context().oscillators.forEach((oscillator) => expect(oscillator.stop).toHaveBeenCalled());
        });

        it("plays again when the condition that stopped it ends", () => {
            hold();
            fall();
            advance(1);
            writeSound("off");
            advance(2);
            const stopped = dropSources().length;

            writeSound("on");
            advance(2);

            expect(dropSources().length).toBeGreaterThan(stopped);
        });
    });

    describe("one player for the whole page", () => {
        it("makes a single chain however many instances hold it", () => {
            hold();
            hold();
            hold();
            fall();

            advance(1);

            const [master] = context().gains;
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().gains.filter((gain) => gain.connected.includes(master))).toHaveLength(1);
            expect(bedSources()).toHaveLength(2);
        });

        it("keeps playing until the last holder lets go", () => {
            const first = hold();
            const second = hold();
            fall();
            advance(1);

            first();
            advance(1);
            const whileHeld = dropSources().length;
            advance(1);
            expect(dropSources().length).toBeGreaterThan(whileHeld);

            second();
            const stopped = context().sources.length;
            advance(3);
            expect(context().sources).toHaveLength(stopped);
        });

        it("never takes another holder away when a release is called twice", () => {
            const first = hold();
            hold();
            fall();
            advance(1);

            first();
            first();
            const before = dropSources().length;
            advance(2);

            expect(dropSources().length).toBeGreaterThan(before);
        });

        it.each([
            ["the Sound Preference", () => writeSound("on")],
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

        it("does not start a second chain when something changes while it is already playing", () => {
            hold();
            fall();
            advance(1);

            writeSound("on");
            setHidden(false);
            advance(1);

            expect(bedSources()).toHaveLength(2);
        });

        it("stops its timer for good when it stops, however long it is left", () => {
            hold();
            fall();
            advance(1);

            writeSound("off");

            expect(vi.getTimerCount()).toBe(1);
        });
    });

    describe("a drop's chain", () => {
        it("goes through a band, a gain and a panner into the bed's output, and lets go of its panner when it ends", () => {
            hold();
            fall();
            const [drop] = dropSources();
            const [dropsBus] = context().gains.slice(2, 3);
            const band = drop.connected[0] as unknown as FakeBand;
            const gain = band.connected[0] as unknown as FakeGain;
            const panner = gain.connected[0] as unknown as FakePanner;

            expect(band.type).toBe("bandpass");
            expect(band.Q.value).toBeGreaterThanOrEqual(1.5);
            expect(panner.connected).toEqual([dropsBus]);
            expect(dropsBus.connected).toEqual([context().gains[1]]);

            drop.onended?.();

            expect(panner.disconnect).toHaveBeenCalled();
        });
    });
});
