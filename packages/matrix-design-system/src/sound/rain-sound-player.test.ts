import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { stubUserActivation } from "../test-utils/user-activation";
import { FakeAudioBuffer } from "../test-utils/fake-audio-context";
import type { FakeBufferSource, FakeGain, FakeOscillator } from "../test-utils/fake-audio-context";
import { configureRainSoundFiles } from "../state/rain-sound/rain-sound-files";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";
import { requestRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { writeSound } from "../state/sound/sound";
import { resetAudioEngine } from "./audio-engine";
import { resetRainSoundClips } from "./rain-sound-clips";
import { acquireRainSoundPlayer } from "./rain-sound-player";

const classic = { stepRate: 10, density: 0.95, columns: 60 };
const overload = { stepRate: 28, density: 0.82, columns: 60 };

const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
};

const context = () => FakeAudioContext.instances[0];

const chirpSources = () => context().oscillators;

const sliceSources = () => context().sources.filter((source) => source.start.mock.calls[0]?.length === 2);

const boomSources = () => context().sources.filter((source) => source.start.mock.calls[0]?.length === 1);

const startOf = (source: FakeBufferSource | FakeOscillator) => source.start.mock.calls[0][0] as number;

const sliceEnd = (source: FakeBufferSource) => source.stop.mock.calls[0][0] as number;

const advance = (seconds: number) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) {
        const ctx = context();

        if (ctx !== undefined) {
            ctx.currentTime += 0.1;
        }

        vi.advanceTimersByTime(100);
    }
};

const advanceAsync = async (seconds: number) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) {
        const ctx = context();

        if (ctx !== undefined) {
            ctx.currentTime += 0.1;
        }

        await vi.advanceTimersByTimeAsync(100);
    }
};

const ROOM_URL = "/media/audio/rain-sound-room.mp3";
const BOOM_URL = "/media/audio/rain-sound-boom.mp3";

type Served = { seconds: number; after?: number } | "not found" | "aborted" | "undecodable";

const serve = (files: { room?: Served; boom?: Served }) => {
    const answer = (url: string) => {
        const served = url === ROOM_URL ? files.room : files.boom;

        if (served === undefined || served === "not found") {
            return Promise.resolve({ ok: false, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) });
        }

        if (served === "aborted") {
            return Promise.reject(new TypeError("Failed to fetch"));
        }

        const seconds = served === "undecodable" ? -1 : served.seconds;
        const response = { ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(Math.max(0, seconds))) };

        if (served === "undecodable" || served.after === undefined) {
            return Promise.resolve(response);
        }

        return new Promise((resolve) => setTimeout(() => resolve(response), served.after));
    };

    const fetchMock = vi.fn((url: string) => answer(url));

    vi.stubGlobal("fetch", fetchMock);
    FakeAudioContext.decode = (data) =>
        data.byteLength === 0
            ? Promise.reject(new DOMException("bad data", "EncodingError"))
            : Promise.resolve(new FakeAudioBuffer(1, data.byteLength * 8000, 8000));

    return fetchMock;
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
        resetRainSoundClips();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.stubGlobal("fetch", vi.fn());
        vi.useFakeTimers();
        setHidden(false);
    });

    afterEach(() => {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    describe("when it plays", () => {
        it("plays the code's chirps while the rain falls, with nothing chosen, on any page", () => {
            hold();
            fall();

            advance(2);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("makes its first sounds straight away, without waiting for the next tick", () => {
            hold();
            fall();

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("plays straight away when the rain is already falling as it is held", () => {
            fall();
            hold();

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when the rain starts to fall after the player is held", () => {
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            fall();
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when the Sound Preference is turned on", () => {
            writeSound("off");
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            writeSound("on");
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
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

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when the tab becomes visible", () => {
            setHidden(true);
            hold();
            fall();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            setHidden(false);
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it.each([
            ["Classic", classic, 0.85 + 0.45 * 0.28],
            ["Overload", overload, 0.85 + 0.45],
        ])("starts the room's level at the intensity of the rain that is falling: %s", (_, rain, level) => {
            hold();
            fall(rain);

            const [, , roomLevel] = context().gains;
            expect(roomLevel.gain.value).toBeCloseTo(level, 10);
        });

        it("schedules each chirp no earlier than the moment it is made, and none in the past", () => {
            hold();
            const seen: number[] = [];
            fall();

            for (let tick = 0; tick < 30; tick += 1) {
                const before = chirpSources().length;

                advance(0.1);
                chirpSources()
                    .slice(before)
                    .forEach((chirp) => seen.push(startOf(chirp) - context().currentTime));
            }

            expect(seen.length).toBeGreaterThan(0);
            expect(Math.min(...seen)).toBeGreaterThanOrEqual(-0.1 - 1e-9);
            expect(Math.max(...seen)).toBeLessThan(0.3 + 15 * 0.048);
        });

        it("plays more chirps in a downpour than in a shower", () => {
            const dropsIn = (rain: typeof classic) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => rain);
                advance(5);
                const count = chirpSources().length;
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

        it("seeds its chirps from chance: a different draw gives a different stream", () => {
            const play = (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => ({ stepRate: 20, density: 0.5, columns: 60 }));
                advance(3);
                const drops = chirpSources().map((source) => [startOf(source), source.frequency.value]);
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
        it("glides the room to the new intensity without stopping, restarting or opening a second chain", () => {
            let rain = classic;
            hold();
            cleanups.push(reportRainFalling(() => rain));
            advance(1);
            const [, , roomLevel] = context().gains;
            const [tone] = context().filters;
            const outputs = context().gains.filter((gain) => gain.connected.includes(context().gains[0]));
            expect(roomLevel.gain.setTargetAtTime).not.toHaveBeenCalled();

            rain = overload;
            advance(1);

            expect(roomLevel.gain.setTargetAtTime).toHaveBeenCalledTimes(1);
            const [target, , timeConstant] = roomLevel.gain.setTargetAtTime.mock.calls[0];
            expect(target).toBeCloseTo(1.3, 10);
            expect(timeConstant).toBeGreaterThan(0);
            expect(tone.frequency.setTargetAtTime).toHaveBeenCalledTimes(1);
            expect(tone.frequency.setTargetAtTime.mock.calls[0][0]).toBeCloseTo(16000, 6);
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().gains.filter((gain) => gain.connected.includes(context().gains[0]))).toEqual(outputs);
            expect(chirpSources().every((source) => source.stop.mock.calls.length === 1)).toBe(true);
        });

        it("sends more chirps, and spreads them wider, as the rain changes, with no restart", () => {
            let rain = { stepRate: 1, density: 0.99, columns: 5 };
            hold();
            cleanups.push(reportRainFalling(() => rain));
            advance(20);
            const before = chirpSources().length;
            const narrow = Math.max(...context().panners.map((panner) => Math.abs(panner.pan.value)));

            rain = { stepRate: 60, density: 0, columns: 500 };
            advance(20);

            expect(chirpSources().length - before).toBeGreaterThan(before * 2);
            expect(Math.max(...context().panners.map((panner) => Math.abs(panner.pan.value)))).toBeGreaterThan(
                narrow * 2,
            );
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("keeps the room as it is while the rain does not change", () => {
            hold();
            fall();

            advance(3);

            const [, , roomLevel] = context().gains;
            expect(roomLevel.gain.setTargetAtTime).not.toHaveBeenCalled();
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

        it("waits for the visitor's first gesture, then plays only fresh chirps", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();

            advance(3);
            expect(chirpSources()).toHaveLength(0);

            context().state = "running";
            context().currentTime = 50;
            vi.advanceTimersByTime(100);

            const starts = chirpSources().map(startOf);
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

        it("keeps going after a chirp that cannot be made", () => {
            hold();
            fall();
            advance(1);
            const created = chirpSources().length;
            const createOscillator = context().createOscillator;
            context().createOscillator = () => {
                throw new Error("boom");
            };

            expect(() => advance(2)).not.toThrow();
            expect(chirpSources()).toHaveLength(created);

            context().createOscillator = createOscillator;
            advance(2);

            expect(chirpSources().length).toBeGreaterThan(created);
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

        it("makes no audio context and no timer for rain that falls at on", () => {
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
                expect(chirpSources().length).toBeGreaterThan(0);
            },
        );

        it("creates and resumes the context inside the gesture, and builds nothing until after it", () => {
            FakeAudioContext.initialState = "suspended";
            hold();
            fall();
            const seen: Array<{ contexts: number; resumed: boolean; filters: number; sources: number }> = [];
            window.addEventListener("click", () => {
                seen.push({
                    contexts: FakeAudioContext.instances.length,
                    resumed: FakeAudioContext.instances[0]?.resume.mock.calls.length > 0,
                    filters: FakeAudioContext.instances[0]?.filters.length,
                    sources: FakeAudioContext.instances[0]?.sources.length,
                });
            });

            gesture("click");

            expect(seen).toEqual([{ contexts: 1, resumed: true, filters: 0, sources: 0 }]);
            expect(context().filters).toHaveLength(0);
            expect(context().sources).toHaveLength(0);

            vi.advanceTimersByTime(0);

            expect(context().filters).toHaveLength(3);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("builds nothing if the Sound Preference is turned off before the task after the gesture runs", () => {
            hold();
            fall();

            gesture();
            writeSound("off");
            advance(1);

            expect(context().filters).toHaveLength(0);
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
            expect(context().filters).toHaveLength(0);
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
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("builds the chain once when something else asks for the sound before the task runs", () => {
            hold();
            fall();

            gesture();
            fall();
            expect(context().sources).toHaveLength(0);
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
            expect(context().filters).toHaveLength(3);
        });

        it("starts straight away when the engine already exists", () => {
            userActivation.activate();
            hold();
            fall();

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("builds one chain only when the page is activated with no event and another rain then falls while it waits", () => {
            hold();
            fall();

            userActivation.activate();
            fall();
            expect(chirpSources().length).toBeGreaterThan(0);

            window.dispatchEvent(new Event("click"));
            vi.advanceTimersByTime(0);

            expect(chirpSources().length).toBeGreaterThan(0);
            expect(context().filters).toHaveLength(3);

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

            expect(chirpSources().length).toBeGreaterThan(0);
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

    describe("the room and the boom", () => {
        const settle = async () => {
            for (let round = 0; round < 6; round += 1) {
                await vi.advanceTimersByTimeAsync(0);
            }
        };

        const sliceLength = (source: FakeBufferSource) => sliceEnd(source) - startOf(source) - 0.05;

        beforeEach(() => {
            cleanups.push(configureRainSoundFiles({ room: ROOM_URL, boom: BOOM_URL }));
        });

        it("asks for no file before the visitor's first gesture, and for each once after it, outside the gesture", () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const userActivation = stubUserActivation(false);

            try {
                hold();
                fall();
                advance(3);
                expect(fetchMock).not.toHaveBeenCalled();

                userActivation.activate();
                window.dispatchEvent(new Event("click"));
                expect(fetchMock).not.toHaveBeenCalled();

                vi.advanceTimersByTime(0);

                expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual([BOOM_URL, ROOM_URL].sort());
            } finally {
                userActivation.restore();
            }
        });

        it("asks for nothing when no file is given", async () => {
            cleanups.push(configureRainSoundFiles({}));
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();

            await advanceAsync(5);

            expect(fetchMock).not.toHaveBeenCalled();
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("plays the chirps at once, before either file is decoded", async () => {
            serve({ room: { seconds: 40, after: 1500 }, boom: { seconds: 5, after: 1500 } });
            hold();
            fall();

            expect(chirpSources().length).toBeGreaterThan(0);
            await advanceAsync(1);
            expect(chirpSources().length).toBeGreaterThan(5);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);
        });

        it("plays the boom as soon as it is decoded, and the room's first slice 3.2 seconds after it", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();

            await settle();
            expect(boomSources()).toHaveLength(1);
            expect(startOf(boomSources()[0])).toBeCloseTo(0.05, 10);
            expect(sliceSources()).toHaveLength(0);

            await advanceAsync(2.8);
            expect(sliceSources()).toHaveLength(0);

            await advanceAsync(1);
            expect(sliceSources()).toHaveLength(1);
            expect(startOf(sliceSources()[0])).toBeCloseTo(3.25, 10);
        });

        it("leaves no timer behind once the boom has been decoded in time: only the tick is left", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();
            expect(vi.getTimerCount()).toBe(2);

            await vi.advanceTimersByTimeAsync(0);
            await vi.advanceTimersByTimeAsync(0);
            await vi.advanceTimersByTimeAsync(0);

            expect(boomSources()).toHaveLength(1);
            expect(vi.getTimerCount()).toBe(1);
        });

        it("plays the boom at unity gain, straight into the output", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();

            await settle();

            const [boom] = boomSources();
            expect(boom.buffer?.duration).toBe(5);
            expect(boom.loop).toBe(false);
            expect(boom.connected).toEqual([context().gains[1]]);
        });

        it("plays the room as endless slices, from the room file, through the room's tone, never past the file", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();

            await advanceAsync(60);

            const slices = sliceSources();
            expect(slices.length).toBeGreaterThanOrEqual(8);
            slices.forEach((source) => {
                const [, offset] = source.start.mock.calls[0] as [number, number];
                const length = sliceLength(source);

                expect(source.buffer?.duration).toBe(40);
                expect(length).toBeGreaterThanOrEqual(6 - 1e-9);
                expect(length).toBeLessThanOrEqual(10 + 1e-9);
                expect(Math.abs(source.playbackRate.value - 1)).toBeLessThanOrEqual(0.02);
                expect(offset + length * source.playbackRate.value).toBeLessThanOrEqual(40 - 0.1 + 1e-9);
                expect(source.connected[0].connected).toEqual([context().filters[0]]);
            });
            slices.slice(1).forEach((source, index) => {
                expect(startOf(source)).toBeCloseTo(startOf(slices[index]) + sliceLength(slices[index]) - 1.5, 6);
            });
        });

        it("plays the boom when it is decoded within 3 seconds, and the room 3.2 seconds after that", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 2800 } });
            hold();
            fall();

            await advanceAsync(3);
            expect(boomSources()).toHaveLength(1);

            const boomAt = startOf(boomSources()[0]);
            expect(boomAt).toBeGreaterThan(2.7);
            await advanceAsync(5);
            expect(startOf(sliceSources()[0])).toBeCloseTo(boomAt + 3.2, 6);
        });

        it("skips a boom that is not decoded within 3 seconds, for good, and starts the room at once", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 3500 } });
            hold();
            fall();

            await advanceAsync(2.9);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);

            await advanceAsync(6);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources().length).toBeGreaterThan(0);
            expect(startOf(sliceSources()[0])).toBeLessThan(3.3);
        });

        it("starts the room as soon as it is ready when there is no boom", async () => {
            cleanups.push(configureRainSoundFiles({ room: ROOM_URL }));
            serve({ room: { seconds: 40 } });
            hold();
            fall();

            await settle();
            await advanceAsync(1);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(1);
            expect(startOf(sliceSources()[0])).toBeLessThan(0.5);
        });

        it("plays the boom and the chirps alone when there is no room", async () => {
            cleanups.push(configureRainSoundFiles({ boom: BOOM_URL }));
            serve({ boom: { seconds: 5 } });
            hold();
            fall();

            await advanceAsync(8);

            expect(boomSources()).toHaveLength(1);
            expect(sliceSources()).toHaveLength(0);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts the room in a moment when the boom is not found, as there is nothing to wait for", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold();
            fall();

            await advanceAsync(1);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(1);
        });

        it("makes the same room for the same draw, and another for another", async () => {
            const play = async (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                resetRainSoundClips();
                serve({ room: { seconds: 40 }, boom: "not found" });
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireRainSoundPlayer();
                const releaseRain = reportRainFalling(() => classic);
                await advanceAsync(30);
                const slices = sliceSources().map((source) => source.start.mock.calls[0]);
                releaseRain();
                release();
                vi.restoreAllMocks();

                return slices;
            };

            const first = await play(0.1);
            expect(first.length).toBeGreaterThan(0);
            expect(await play(0.1)).toEqual(first);
            expect(await play(0.9)).not.toEqual(first);
        });

        it("plays the boom once per page load: never again when the sound is turned off and on", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();
            await advanceAsync(5);
            const slicesBefore = sliceSources().length;
            expect(boomSources()).toHaveLength(1);

            writeSound("off");
            await advanceAsync(2);
            writeSound("on");
            await advanceAsync(1);

            expect(boomSources()).toHaveLength(1);
            expect(sliceSources().length).toBeGreaterThan(slicesBefore);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        it("starts the room again at once on a restart, with no wait for a boom that will not come", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();
            await advanceAsync(5);
            writeSound("off");
            await advanceAsync(2);
            const slicesBefore = sliceSources().length;
            const restartedAt = context().currentTime;

            writeSound("on");
            await advanceAsync(1);

            expect(sliceSources().length).toBe(slicesBefore + 1);
            expect(startOf(sliceSources()[slicesBefore]) - restartedAt).toBeLessThan(0.5);
        });

        it("plays the boom once per page load: never again when the rain falls on another page", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const first = hold();
            const release = fall();
            await advanceAsync(5);
            release();
            first();
            await advanceAsync(2);

            hold();
            fall();
            await advanceAsync(3);

            expect(boomSources()).toHaveLength(1);
            expect(sliceSources().length).toBeGreaterThan(1);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        it("keeps the decoded files across restarts: the same buffers play again", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold();
            fall();
            await advanceAsync(2);
            writeSound("off");
            await advanceAsync(2);
            writeSound("on");
            await advanceAsync(2);

            const buffers = sliceSources().map((source) => source.buffer);
            expect(buffers.length).toBeGreaterThan(1);
            expect(new Set(buffers).size).toBe(1);
        });

        it.each([
            ["not found", "not found" as const],
            ["aborted by the network", "aborted" as const],
            ["not decodable", "undecodable" as const],
        ])("plays on without a room that is %s: the chirps and the boom, no throw, no retry", async (_, failure) => {
            const fetchMock = serve({ room: failure, boom: { seconds: 5 } });
            hold();

            expect(() => fall()).not.toThrow();
            await advanceAsync(6);
            writeSound("off");
            await advanceAsync(1);
            writeSound("on");
            await advanceAsync(4);

            expect(sliceSources()).toHaveLength(0);
            expect(boomSources()).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(20);
            expect(fetchMock.mock.calls.filter(([url]) => url === ROOM_URL)).toHaveLength(1);
        });

        it.each([
            ["not found", "not found" as const],
            ["aborted by the network", "aborted" as const],
            ["not decodable", "undecodable" as const],
        ])(
            "plays on without a boom that is %s: the chirps and the room at once, no throw, no retry",
            async (_, failure) => {
                const fetchMock = serve({ room: { seconds: 40 }, boom: failure });
                hold();

                expect(() => fall()).not.toThrow();
                await advanceAsync(6);
                writeSound("off");
                await advanceAsync(1);
                writeSound("on");
                await advanceAsync(4);

                expect(boomSources()).toHaveLength(0);
                expect(sliceSources().length).toBeGreaterThan(1);
                expect(startOf(sliceSources()[0])).toBeLessThan(1);
                expect(chirpSources().length).toBeGreaterThan(20);
                expect(fetchMock.mock.calls.filter(([url]) => url === BOOM_URL)).toHaveLength(1);
            },
        );

        it("plays the chirps alone when neither file can be had", async () => {
            serve({ room: "aborted", boom: "not found" });
            hold();
            fall();

            await advanceAsync(10);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);
            expect(chirpSources().length).toBeGreaterThan(20);
        });

        it("plays nothing of a file that arrives after it stopped, and keeps the file for the next start", async () => {
            const fetchMock = serve({ room: { seconds: 40, after: 2000 }, boom: { seconds: 5, after: 1000 } });
            hold();
            fall();
            await advanceAsync(0.5);

            writeSound("off");
            await advanceAsync(4);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);

            const stopped = context().sources.length;
            await advanceAsync(2);
            expect(context().sources).toHaveLength(stopped);

            writeSound("on");
            await advanceAsync(2);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources().length).toBeGreaterThan(0);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        it("fades the room and the boom out when it stops, then stops and disconnects every one of them", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold();
            fall();
            await advanceAsync(6);
            const sources = [...sliceSources(), ...boomSources()];
            const out = context().gains[1] as FakeGain;
            expect(sources.length).toBeGreaterThan(1);

            writeSound("off");

            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            const stops = sources.map((source) => source.stop.mock.calls.length);

            await advanceAsync(1.5);

            sources.forEach((source, index) => {
                expect(source.stop.mock.calls.length).toBeGreaterThan(stops[index] - 1);
                expect(source.disconnect).toHaveBeenCalled();
            });
            boomSources().forEach((source) => expect(source.stop).toHaveBeenCalled());
            expect(context().sources.every((source) => source.disconnect.mock.calls.length > 0)).toBe(true);
        });

        it("glides the room's tone and level with the rain while it plays, without a restart", async () => {
            let rain = classic;
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold();
            cleanups.push(reportRainFalling(() => rain));
            await advanceAsync(3);
            const slices = sliceSources().length;
            const [, , roomLevel] = context().gains;
            const [tone] = context().filters;

            rain = overload;
            await advanceAsync(1);

            expect(roomLevel.gain.setTargetAtTime).toHaveBeenCalledWith(
                expect.closeTo(1.3, 10),
                expect.any(Number),
                0.4,
            );
            expect(tone.frequency.setTargetAtTime).toHaveBeenCalledWith(
                expect.closeTo(16000, 6),
                expect.any(Number),
                0.4,
            );
            expect(sliceSources().length).toBe(slices);
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("keeps scheduling nothing while the context is not running, and never throws", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold();
            fall();
            await advanceAsync(1);
            context().state = "suspended";
            const made = context().sources.length + context().oscillators.length;

            await advanceAsync(10);

            expect(context().sources.length + context().oscillators.length).toBe(made);
        });
    });

    describe("when it stops", () => {
        const playingThen = (stop: () => void) => {
            hold();
            fall();
            advance(1);
            expect(chirpSources().length).toBeGreaterThan(0);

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
            const nodes = [...context().gains.slice(1), ...context().filters, ...context().oscillators];

            writeSound("off");

            expect(out.gain.cancelScheduledValues).toHaveBeenCalled();
            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            expect(out.gain.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);
            nodes.forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());
            const stops = context().oscillators.map((oscillator) => oscillator.stop.mock.calls.length);

            vi.advanceTimersByTime(400);
            context().oscillators.forEach((oscillator, index) =>
                expect(oscillator.stop.mock.calls.length).toBe(stops[index]),
            );

            vi.advanceTimersByTime(1000);

            nodes.forEach((node) => expect(node.disconnect).toHaveBeenCalled());
            context().oscillators.forEach((oscillator, index) =>
                expect(oscillator.stop.mock.calls.length).toBe(stops[index] + 1),
            );
        });

        it("plays again when the condition that stopped it ends", () => {
            hold();
            fall();
            advance(1);
            writeSound("off");
            advance(2);
            const stopped = chirpSources().length;

            writeSound("on");
            advance(2);

            expect(chirpSources().length).toBeGreaterThan(stopped);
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
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("keeps playing until the last holder lets go", () => {
            const first = hold();
            const second = hold();
            fall();
            advance(1);

            first();
            advance(1);
            const whileHeld = chirpSources().length;
            advance(1);
            expect(chirpSources().length).toBeGreaterThan(whileHeld);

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
            const before = chirpSources().length;
            advance(2);

            expect(chirpSources().length).toBeGreaterThan(before);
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

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("stops its timer for good when it stops, however long it is left", () => {
            hold();
            fall();
            advance(1);

            writeSound("off");

            expect(vi.getTimerCount()).toBe(1);
        });
    });

    describe("a packet's chain", () => {
        it("goes through a gain and a panner into the chirps' bus, and lets go of its panner when it ends", () => {
            hold();
            fall();
            const [chirp] = chirpSources();
            const gain = chirp.connected[0] as unknown as FakeGain;
            const panner = gain.connected[0];
            const chirpsBus = context().gains[3];

            expect(chirp.type).toMatch(/^(sine|square)$/);
            expect(panner.connected).toEqual([chirpsBus]);
            expect(chirpsBus.connected).toEqual([context().filters[1]]);

            const packetChirps = chirpSources().filter((other) => other.connected[0]?.connected[0] === panner);
            packetChirps.forEach((other) => other.onended?.());

            expect(panner.disconnect).toHaveBeenCalled();
        });
    });
});
