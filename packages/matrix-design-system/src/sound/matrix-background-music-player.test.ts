import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { stubUserActivation } from "../test-utils/user-activation";
import { FakeAudioBuffer } from "../test-utils/fake-audio-context";
import type { FakeBufferSource, FakeGain, FakeOscillator } from "../test-utils/fake-audio-context";
import { requestMatrixBackgroundMusicSilence } from "../state/matrix-background-music/matrix-background-music-silence";
import { writeSound } from "../state/sound/sound";
import { resetAudioEngine } from "./audio-engine";
import { resetMatrixBackgroundMusicClips } from "./matrix-background-music-clips";
import {
    hasMatrixBackgroundMusicBoomPlayed,
    hasMatrixBackgroundMusicStartedInTab,
    markMatrixBackgroundMusicStartedInTab,
} from "./matrix-background-music-tab";
import { createSeededRandom } from "./seeded-random";
import { acquireMatrixBackgroundMusicPlayer } from "./matrix-background-music-player";
import type { MatrixBackgroundMusicFiles } from "./matrix-background-music-player";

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

const ROOM_URL = "/media/audio/room.mp3";
const BOOM_URL = "/media/audio/boom.mp3";
const bothFiles: MatrixBackgroundMusicFiles = { room: ROOM_URL, boom: BOOM_URL };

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

describe("acquireMatrixBackgroundMusicPlayer", () => {
    const cleanups: Array<() => void> = [];

    const hold = (files: MatrixBackgroundMusicFiles = {}) => {
        const release = acquireMatrixBackgroundMusicPlayer(files);
        cleanups.push(release);

        return release;
    };

    const letGo = async (release: () => void) => {
        release();
        await Promise.resolve();
    };

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        FakeAudioContext.reset();
        resetAudioEngine();
        resetMatrixBackgroundMusicClips();
        vi.stubGlobal("AudioContext", FakeAudioContext);
        vi.stubGlobal("fetch", vi.fn());
        vi.useFakeTimers();
        setHidden(false);
    });

    afterEach(async () => {
        cleanups.splice(0).forEach((cleanup) => cleanup());
        await Promise.resolve();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe("when it plays", () => {
        it("plays the code's chirps as soon as it is held, on any page, with no rain anywhere", () => {
            hold();

            advance(2);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("makes its first sounds straight away, without waiting for the next tick", () => {
            hold();

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when the Sound Preference is turned on", () => {
            writeSound("off");
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            writeSound("on");
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when silence is released", () => {
            const release = requestMatrixBackgroundMusicSilence();
            cleanups.push(release);
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            release();
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts when the tab becomes visible", () => {
            setHidden(true);
            hold();
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            setHidden(false);
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("plays the room at the one fixed level: a lowpass at 8080 Hz and a gain of 0.976", () => {
            hold();

            const [, , roomLevel] = context().gains;
            const [tone] = context().filters;
            expect(roomLevel.gain.value).toBeCloseTo(0.976, 10);
            expect(tone.frequency.value).toBeCloseTo(8080, 6);
        });

        it("keeps that level as it plays, never gliding it", () => {
            hold();

            advance(10);

            const [, , roomLevel] = context().gains;
            const [tone] = context().filters;
            expect(roomLevel.gain.setTargetAtTime).not.toHaveBeenCalled();
            expect(tone.frequency.setTargetAtTime).not.toHaveBeenCalled();
        });

        it("sends 4.02 packets of chirps a second, about", () => {
            hold();

            advance(120);

            const perSecond = context().panners.length / 120;
            expect(perSecond).toBeGreaterThan(4.02 * 0.8);
            expect(perSecond).toBeLessThan(4.02 * 1.2);
        });

        it("spreads the chirps over the full stereo field, never past 0.9", () => {
            hold();

            advance(60);

            const pans = context().panners.map((panner) => panner.pan.value);
            expect(Math.max(...pans)).toBeGreaterThan(0.7);
            expect(Math.min(...pans)).toBeLessThan(-0.7);
            expect(Math.max(...pans.map(Math.abs))).toBeLessThanOrEqual(0.9);
        });

        it("schedules each chirp no earlier than the moment it is made, and none in the past", () => {
            hold();
            const seen: number[] = [];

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

        it("seeds its chirps from chance: a different draw gives a different stream", async () => {
            const play = async (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireMatrixBackgroundMusicPlayer();
                advance(3);
                const drops = chirpSources().map((source) => [startOf(source), source.frequency.value]);
                await letGo(release);
                vi.restoreAllMocks();

                return drops;
            };

            const first = await play(0.1);
            expect(first.length).toBeGreaterThan(0);
            expect(await play(0.1)).toEqual(first);
            expect(await play(0.9)).not.toEqual(first);
        });
    });

    describe("when it must not play", () => {
        it("never plays at off, and never even opens an audio context", () => {
            writeSound("off");
            hold();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays while the tab is hidden", () => {
            setHidden(true);
            hold();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays while silence has been asked for", () => {
            cleanups.push(requestMatrixBackgroundMusicSilence());
            hold();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("never plays before it is held at all", () => {
            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("waits for the visitor's first gesture, then plays only fresh chirps", () => {
            FakeAudioContext.initialState = "suspended";
            hold();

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

            expect(() => {
                hold();
                vi.advanceTimersByTime(2000);
            }).not.toThrow();
        });

        it("keeps going after a chirp that cannot be made", () => {
            hold();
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
            const original = FakeAudioContext.prototype.createGain;
            FakeAudioContext.prototype.createGain = () => {
                throw new Error("boom");
            };

            try {
                expect(() => hold()).not.toThrow();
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

        it("makes no audio context and no timer for music at on", () => {
            hold();

            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it.each(["keydown", "click", "pointerup", "touchend"])(
            "starts on the first %s, with no second gesture",
            (type) => {
                hold();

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

            gesture();
            writeSound("off");
            advance(1);

            expect(context().filters).toHaveLength(0);
            expect(context().sources).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("drops the task after the gesture as soon as the Sound Preference is turned off", () => {
            hold();

            gesture();
            writeSound("off");

            expect(vi.getTimerCount()).toBe(0);
        });

        it("drops the task after the gesture when the player stops, and builds nothing afterwards", async () => {
            const release = hold();

            gesture();
            await letGo(release);

            expect(vi.getTimerCount()).toBe(0);
            advance(1);
            expect(context().sources).toHaveLength(0);
            expect(context().filters).toHaveLength(0);
        });

        it("builds nothing if the Sound Preference is found off when the task runs, even with no event to say so", () => {
            hold();

            gesture();
            localStorage.setItem("fabrizioduroni_sound", "off");
            advance(1);

            expect(context().filters).toHaveLength(0);
            expect(chirpSources()).toHaveLength(0);
            expect(context().sources).toHaveLength(0);
        });

        it("builds the chain once when something else asks for it before the task runs", () => {
            hold();

            gesture();
            writeSound("on");
            expect(context().sources).toHaveLength(0);
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
            expect(context().filters).toHaveLength(3);
        });

        it("starts straight away when the engine already exists", () => {
            userActivation.activate();
            hold();

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("builds one chain only when the page is activated with no event and something then asks while it waits", () => {
            hold();

            userActivation.activate();
            writeSound("on");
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

            window.dispatchEvent(new Event("keydown"));
            advance(1);
            expect(FakeAudioContext.instances).toHaveLength(0);

            gesture("click");
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("ignores events that are not activations", () => {
            hold();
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
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                gesture();
                vi.advanceTimersByTime(0);

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
            });

            it("are all removed when the player stops, and a gesture afterwards does nothing", async () => {
                const spies = waitingListeners();
                const release = hold();
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                await letGo(release);

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
                gesture();
                advance(1);
                expect(FakeAudioContext.instances).toHaveLength(0);
            });

            it("are all removed when the Sound Preference is turned off", () => {
                const spies = waitingListeners();
                hold();
                const waiting = spies.added();
                expect(waiting).toHaveLength(4);

                writeSound("off");

                const removed = spies.removed();
                expect(waiting.every(([, listener]) => removed.includes(listener))).toBe(true);
            });

            it("are added once, however often the player is asked again", () => {
                const spies = waitingListeners();
                hold();
                writeSound("on");
                writeSound("on");
                writeSound("on");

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

        it("asks for no file before the visitor's first gesture, and for each once after it, outside the gesture", () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const userActivation = stubUserActivation(false);

            try {
                hold(bothFiles);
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
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold({});

            await advanceAsync(5);

            expect(fetchMock).not.toHaveBeenCalled();
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("plays the chirps at once, before either file is decoded", async () => {
            serve({ room: { seconds: 40, after: 1500 }, boom: { seconds: 5, after: 1500 } });
            hold(bothFiles);

            expect(chirpSources().length).toBeGreaterThan(0);
            await advanceAsync(1);
            expect(chirpSources().length).toBeGreaterThan(5);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);
        });

        it("plays the boom as soon as it is decoded, and the room's first slice 3.2 seconds after it", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);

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
            hold(bothFiles);
            expect(vi.getTimerCount()).toBe(2);

            await vi.advanceTimersByTimeAsync(0);
            await vi.advanceTimersByTimeAsync(0);
            await vi.advanceTimersByTimeAsync(0);

            expect(boomSources()).toHaveLength(1);
            expect(vi.getTimerCount()).toBe(1);
        });

        it("plays the boom at unity gain, straight into the output", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);

            await settle();

            const [boom] = boomSources();
            expect(boom.buffer?.duration).toBe(5);
            expect(boom.loop).toBe(false);
            expect(boom.connected).toEqual([context().gains[1]]);
        });

        it("plays the room as endless slices, from the room file, through the room's tone, never past the file", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);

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
            hold(bothFiles);

            await advanceAsync(3);
            expect(boomSources()).toHaveLength(1);

            const boomAt = startOf(boomSources()[0]);
            expect(boomAt).toBeGreaterThan(2.7);
            await advanceAsync(5);
            expect(startOf(sliceSources()[0])).toBeCloseTo(boomAt + 3.2, 6);
        });

        it("skips a boom that is not decoded within 3 seconds in that start, and starts the room at once", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 3500 } });
            hold(bothFiles);

            await advanceAsync(2.9);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);

            await advanceAsync(6);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources().length).toBeGreaterThan(0);
            expect(startOf(sliceSources()[0])).toBeLessThan(3.3);
        });

        it("starts the room as soon as it is ready when there is no boom", async () => {
            serve({ room: { seconds: 40 } });
            hold({ room: ROOM_URL });

            await settle();
            await advanceAsync(1);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(1);
            expect(startOf(sliceSources()[0])).toBeLessThan(0.5);
        });

        it("plays the boom and the chirps alone when there is no room", async () => {
            serve({ boom: { seconds: 5 } });
            hold({ boom: BOOM_URL });

            await advanceAsync(8);

            expect(boomSources()).toHaveLength(1);
            expect(sliceSources()).toHaveLength(0);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("starts the room in a moment when the boom is not found, as there is nothing to wait for", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold(bothFiles);

            await advanceAsync(1);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(1);
        });

        it("makes the same room for the same draw, and another for another", async () => {
            const play = async (draw: number) => {
                FakeAudioContext.reset();
                resetAudioEngine();
                resetMatrixBackgroundMusicClips();
                sessionStorage.clear();
                serve({ room: { seconds: 40 }, boom: "not found" });
                vi.spyOn(Math, "random").mockReturnValue(draw);
                const release = acquireMatrixBackgroundMusicPlayer(bothFiles);
                await advanceAsync(30);
                const slices = sliceSources().map((source) => source.start.mock.calls[0]);
                release();
                await Promise.resolve();
                vi.restoreAllMocks();

                return slices;
            };

            const first = await play(0.1);
            expect(first.length).toBeGreaterThan(0);
            expect(await play(0.1)).toEqual(first);
            expect(await play(0.9)).not.toEqual(first);
        });

        it("plays the boom once per tab: never again when the sound is turned off and on", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);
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
            hold(bothFiles);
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

        it("keeps the decoded files across restarts: the same buffers play again", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold(bothFiles);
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
            expect(() => hold(bothFiles)).not.toThrow();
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
                expect(() => hold(bothFiles)).not.toThrow();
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
            hold(bothFiles);

            await advanceAsync(10);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);
            expect(chirpSources().length).toBeGreaterThan(20);
        });

        it("plays nothing of a file that arrives after it stopped, and keeps the file for the boom of the next start", async () => {
            const fetchMock = serve({ room: { seconds: 40, after: 2000 }, boom: { seconds: 5, after: 1000 } });
            hold(bothFiles);
            await advanceAsync(0.5);

            writeSound("off");
            await advanceAsync(4);

            expect(boomSources()).toHaveLength(0);
            expect(sliceSources()).toHaveLength(0);

            const stopped = context().sources.length;
            await advanceAsync(2);
            expect(context().sources).toHaveLength(stopped);

            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);

            writeSound("on");
            await advanceAsync(6);

            expect(boomSources()).toHaveLength(1);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
            expect(sliceSources().length).toBeGreaterThan(0);
            expect(fetchMock).toHaveBeenCalledTimes(2);
        });

        it("fades the room and the boom out when it stops, then stops and disconnects every one of them", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);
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

        it("keeps scheduling nothing while the context is not running, and never throws", async () => {
            serve({ room: { seconds: 40 }, boom: "not found" });
            hold(bothFiles);
            await advanceAsync(1);
            context().state = "suspended";
            const made = context().sources.length + context().oscillators.length;

            await advanceAsync(10);

            expect(context().sources.length + context().oscillators.length).toBe(made);
        });

        it("plays the boom once per tab: a second page load in the same tab does not boom again", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const first = hold(bothFiles);
            await advanceAsync(5);
            expect(boomSources()).toHaveLength(1);
            await letGo(first);
            await advanceAsync(2);

            FakeAudioContext.reset();
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            vi.resetModules();
            const reloaded = await import("./matrix-background-music-player");
            cleanups.push(reloaded.acquireMatrixBackgroundMusicPlayer(bothFiles));
            await advanceAsync(5);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources().length).toBeGreaterThan(0);
            expect(startOf(sliceSources()[0])).toBeLessThan(0.5);
        });

        it("plays the boom again in a new tab, which has an empty sessionStorage", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const first = hold(bothFiles);
            await advanceAsync(5);
            await letGo(first);
            await advanceAsync(2);

            sessionStorage.clear();
            FakeAudioContext.reset();
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            vi.resetModules();
            const another = await import("./matrix-background-music-player");
            cleanups.push(another.acquireMatrixBackgroundMusicPlayer(bothFiles));
            await advanceAsync(5);

            expect(boomSources()).toHaveLength(1);
        });

        it("plays the boom once per page load when sessionStorage throws", async () => {
            vi.stubGlobal("sessionStorage", {
                getItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
                setItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
            });
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);
            await advanceAsync(5);
            expect(boomSources()).toHaveLength(1);

            writeSound("off");
            await advanceAsync(2);
            writeSound("on");
            await advanceAsync(5);

            expect(boomSources()).toHaveLength(1);
        });
    });

    describe("when it stops", () => {
        const playingThen = (stop: () => void) => {
            hold();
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

        it("stops when silence is requested", () => {
            const { before, after } = playingThen(() => cleanups.push(requestMatrixBackgroundMusicSilence()));

            expect(after).toBe(before);
        });

        it("fades the output out, then stops and disconnects every node", () => {
            hold();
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
            advance(1);
            writeSound("off");
            advance(2);
            const stopped = chirpSources().length;

            writeSound("on");
            advance(2);

            expect(chirpSources().length).toBeGreaterThan(stopped);
        });

        it("plays again without a boom when the last silence is released", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);
            await advanceAsync(5);
            const release = requestMatrixBackgroundMusicSilence();
            await advanceAsync(2);
            const stopped = context().sources.length + chirpSources().length;
            await advanceAsync(2);
            expect(context().sources.length + chirpSources().length).toBe(stopped);

            release();
            await advanceAsync(3);

            expect(context().sources.length + chirpSources().length).toBeGreaterThan(stopped);
            expect(boomSources()).toHaveLength(1);
        });

        it("plays again only when every silence request is released, and releasing one twice is safe", () => {
            hold();
            advance(1);
            const first = requestMatrixBackgroundMusicSilence();
            const second = requestMatrixBackgroundMusicSilence();
            cleanups.push(first, second);
            advance(2);
            const stopped = chirpSources().length;

            first();
            first();
            advance(2);
            expect(chirpSources()).toHaveLength(stopped);

            second();
            advance(2);
            expect(chirpSources().length).toBeGreaterThan(stopped);
        });

        it("stops its timer for good when it stops, however long it is left", () => {
            hold();
            advance(1);

            writeSound("off");

            expect(vi.getTimerCount()).toBe(1);
        });
    });

    describe("one player for the whole site", () => {
        it("makes a single chain however many instances hold it", () => {
            hold();
            hold();
            hold();

            advance(1);

            const [master] = context().gains;
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().gains.filter((gain) => gain.connected.includes(master))).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("keeps playing until the last holder lets go", async () => {
            const first = hold();
            const second = hold();
            advance(1);

            await letGo(first);
            advance(1);
            const whileHeld = chirpSources().length;
            advance(1);
            expect(chirpSources().length).toBeGreaterThan(whileHeld);

            await letGo(second);
            const stopped = context().sources.length;
            advance(3);
            expect(context().sources).toHaveLength(stopped);
        });

        it("never takes another holder away when a release is called twice", async () => {
            const first = hold();
            hold();
            advance(1);

            await letGo(first);
            await letGo(first);
            const before = chirpSources().length;
            advance(2);

            expect(chirpSources().length).toBeGreaterThan(before);
        });

        it("stops listening to the Sound Preference once the last holder lets go", async () => {
            writeSound("off");
            await letGo(hold());

            writeSound("on");
            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("stops listening to the tab's visibility once the last holder lets go", async () => {
            setHidden(true);
            await letGo(hold());

            setHidden(false);
            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("stops listening to silence requests once the last holder lets go", async () => {
            const release = requestMatrixBackgroundMusicSilence();
            cleanups.push(release);
            await letGo(hold());

            release();
            advance(3);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("does not start a second chain when something changes while it is already playing", () => {
            hold();
            advance(1);

            writeSound("on");
            setHidden(false);
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().filters).toHaveLength(3);
        });

        it("keeps the same session when its holder unmounts and mounts again in the same commit", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const first = hold(bothFiles);
            await advanceAsync(6);
            const slices = sliceSources().length;
            const chirps = chirpSources().length;

            first();
            hold(bothFiles);
            await Promise.resolve();
            await advanceAsync(6);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().filters).toHaveLength(3);
            expect(boomSources()).toHaveLength(1);
            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(chirpSources().length).toBeGreaterThan(chirps);
            expect(sliceSources().length).toBeGreaterThan(slices);
            const out = context().gains[1] as FakeGain;
            expect(out.gain.setTargetAtTime).not.toHaveBeenCalled();
        });

        it("keeps the same session through a client-side navigation: every holder lets go and a new one takes over", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const page = hold(bothFiles);
            await advanceAsync(6);
            const starts = [...sliceSources(), ...boomSources()].map((source) => source.start.mock.calls.length);

            page();
            const next = hold(bothFiles);
            await advanceAsync(10);

            expect(next).toBeTypeOf("function");
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().gains.filter((gain) => gain.connected.includes(context().gains[0]))).toHaveLength(1);
            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(boomSources()).toHaveLength(1);
            expect(starts.every((count) => count === 1)).toBe(true);
        });

        it("stops once, and never throws, when the last holder lets go, another takes over and lets go before the commit ends", async () => {
            const first = hold();
            advance(1);
            const out = context().gains[1] as FakeGain;

            first();
            const second = hold();
            second();
            await Promise.resolve();
            await Promise.resolve();

            expect(out.gain.setTargetAtTime).toHaveBeenCalledTimes(1);
            const stopped = context().sources.length + chirpSources().length;
            advance(3);
            expect(context().sources.length + chirpSources().length).toBe(stopped);
        });

        it("stops for real once its last holder has let go and nobody took over", async () => {
            const release = hold();
            advance(1);
            const out = context().gains[1] as FakeGain;
            expect(out.gain.setTargetAtTime).not.toHaveBeenCalled();

            release();
            expect(out.gain.setTargetAtTime).not.toHaveBeenCalled();
            await Promise.resolve();

            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, expect.any(Number), expect.any(Number));
            const stopped = context().sources.length;
            advance(3);
            expect(context().sources).toHaveLength(stopped);
        });

        it("takes the files of the holder that took over", async () => {
            const fetchMock = serve({ room: { seconds: 40 } });
            const userActivation = stubUserActivation(false);

            try {
                const first = hold({ room: "/old.mp3" });

                first();
                hold({ room: ROOM_URL });
                userActivation.activate();
                window.dispatchEvent(new Event("click"));
                await advanceAsync(1);

                expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([ROOM_URL]);
            } finally {
                userActivation.restore();
            }
        });
    });

    describe("a packet's chain", () => {
        it("goes through a gain and a panner into the chirps' bus, and lets go of its panner when it ends", () => {
            hold();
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

    describe("the opening boom is marked as played only when it starts", () => {
        const settle = async () => {
            for (let round = 0; round < 6; round += 1) {
                await vi.advanceTimersByTimeAsync(0);
            }
        };

        it("is not marked while the boom is only being fetched, and is marked once it starts", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 1000 } });
            hold(bothFiles);

            await advanceAsync(0.5);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);
            expect(boomSources()).toHaveLength(0);

            await advanceAsync(1);
            expect(boomSources()).toHaveLength(1);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
        });

        it("plays it on a first start that was silenced before it, once the silence is released", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 1000 } });
            hold(bothFiles);
            await advanceAsync(0.3);

            const release = requestMatrixBackgroundMusicSilence();
            await advanceAsync(2);
            expect(boomSources()).toHaveLength(0);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);

            release();
            await advanceAsync(2);

            expect(boomSources()).toHaveLength(1);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
        });

        it("plays it on a restart after the first start gave up waiting for it, from the cache, and the room follows", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 3500 } });
            hold(bothFiles);
            await advanceAsync(4);
            expect(boomSources()).toHaveLength(0);
            writeSound("off");
            await advanceAsync(1);
            writeSound("on");
            const restartedAt = context().currentTime;
            await advanceAsync(5);

            expect(boomSources()).toHaveLength(1);
            expect(startOf(boomSources()[0]) - restartedAt).toBeLessThan(0.5);
            const slices = sliceSources().filter((source) => startOf(source) > restartedAt);
            expect(startOf(slices[0])).toBeCloseTo(startOf(boomSources()[0]) + 3.2, 6);
            expect(fetchMock.mock.calls.filter(([url]) => url === BOOM_URL)).toHaveLength(1);
        });

        it("starts the room at once on a start that does not play the boom", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 3500 } });
            hold(bothFiles);
            await advanceAsync(4);
            writeSound("off");
            await advanceAsync(1);
            writeSound("on");
            await advanceAsync(3);
            writeSound("off");
            await advanceAsync(1);
            const slicesBefore = sliceSources().length;
            const restartedAt = context().currentTime;

            writeSound("on");
            await advanceAsync(1);

            expect(boomSources()).toHaveLength(1);
            expect(startOf(sliceSources()[slicesBefore]) - restartedAt).toBeLessThan(0.5);
        });

        it("is never played twice by two sessions of one tab racing for it", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 1000 } });
            hold(bothFiles);
            await advanceAsync(0.3);

            vi.resetModules();
            const other = await import("./matrix-background-music-player");
            cleanups.push(other.acquireMatrixBackgroundMusicPlayer(bothFiles));
            await advanceAsync(3);

            const booms = FakeAudioContext.instances.flatMap((instance) =>
                instance.sources.filter((source) => source.start.mock.calls[0]?.length === 1),
            );
            expect(booms).toHaveLength(1);
        });

        it("is never played by an ended session whose boom arrives late, and the boom is not marked", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 2000 } });
            hold(bothFiles);
            await advanceAsync(0.5);

            writeSound("off");
            await advanceAsync(4);

            expect(boomSources()).toHaveLength(0);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);
        });

        it("is neither played nor marked while the context is not running, and plays on the next start that is", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 1000 } });
            hold(bothFiles);
            context().state = "suspended";
            await advanceAsync(3);

            expect(boomSources()).toHaveLength(0);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);

            context().state = "running";
            writeSound("off");
            await advanceAsync(1);
            writeSound("on");
            await advanceAsync(2);

            expect(boomSources()).toHaveLength(1);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
        });

        it("is never marked for a boom that is not found, not decodable or not given, and is not asked for twice", async () => {
            const fetchMock = serve({ room: { seconds: 40 }, boom: "not found" });
            hold(bothFiles);
            await advanceAsync(2);
            writeSound("off");
            await advanceAsync(1);
            writeSound("on");
            await advanceAsync(2);

            expect(boomSources()).toHaveLength(0);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);
            expect(fetchMock.mock.calls.filter(([url]) => url === BOOM_URL)).toHaveLength(1);
        });

        it("is not fetched at all in a tab that has already heard it", async () => {
            sessionStorage.setItem("fabrizioduroni_matrixBackgroundMusicBoomPlayed", "true");
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            hold(bothFiles);

            await settle();

            expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([ROOM_URL]);
            expect(boomSources()).toHaveLength(0);
        });

        it("is heard at most once per tab over any interleaving, and exactly once when a start can play it", async () => {
            for (let seed = 1; seed <= 25; seed += 1) {
                const random = createSeededRandom(seed);
                const boomAfter = [0, 500, 2500, 3500, 6000][Math.floor(random() * 5)];

                FakeAudioContext.reset();
                resetAudioEngine();
                resetMatrixBackgroundMusicClips();
                sessionStorage.clear();
                serve({ room: { seconds: 40 }, boom: { seconds: 5, after: boomAfter } });
                const silences: Array<() => void> = [];
                const release = acquireMatrixBackgroundMusicPlayer(bothFiles);
                const booms = () => context().sources.filter((source) => source.start.mock.calls[0]?.length === 1);

                for (let step = 0; step < 14; step += 1) {
                    const draw = random();

                    if (draw < 0.2) {
                        writeSound("off");
                    } else if (draw < 0.4) {
                        writeSound("on");
                    } else if (draw < 0.55) {
                        silences.push(requestMatrixBackgroundMusicSilence());
                    } else if (draw < 0.7) {
                        silences.pop()?.();
                    } else {
                        await advanceAsync(random() * 2);
                    }

                    expect(booms().length).toBeLessThanOrEqual(1);
                }

                silences.splice(0).forEach((undo) => undo());
                writeSound("off");
                await advanceAsync(7);
                expect(booms().length).toBeLessThanOrEqual(1);
                writeSound("on");
                await advanceAsync(6);

                expect(booms()).toHaveLength(1);
                release();
                await Promise.resolve();
            }
        }, 30000);

        it("never throws over those interleavings when sessionStorage throws, and still plays it once", async () => {
            vi.stubGlobal("sessionStorage", {
                getItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
                setItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
            });
            serve({ room: { seconds: 40 }, boom: { seconds: 5, after: 500 } });
            hold(bothFiles);

            for (let step = 0; step < 6; step += 1) {
                writeSound(step % 2 === 0 ? "off" : "on");
                await advanceAsync(1);
            }

            writeSound("on");
            await advanceAsync(4);

            expect(boomSources()).toHaveLength(1);
        });
    });

    describe("on arrival in a tab where the music has already started", () => {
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

        it("writes the mark when a session first builds on a running context, and not before", () => {
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);
            hold();
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);

            gesture();
            vi.advanceTimersByTime(0);

            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(true);
        });

        it("writes the mark only once the context runs, when it was still suspended at the first build", () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            hold();
            gesture();
            vi.advanceTimersByTime(0);
            advance(1);

            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);

            context().state = "running";
            advance(1);

            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(true);
        });

        it("starts with no gesture when the browser lets the context run", () => {
            markMatrixBackgroundMusicStartedInTab();

            hold();
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("fetches its files on arrival, with no gesture", async () => {
            markMatrixBackgroundMusicStartedInTab();
            const fetchMock = serve({ room: { seconds: 40 }, boom: { seconds: 5 } });

            hold(bothFiles);
            await advanceAsync(1);

            expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual([BOOM_URL, ROOM_URL]);
            expect(boomSources()).toHaveLength(1);
        });

        it("builds once and keeps the one context when the first gesture comes after it started", () => {
            markMatrixBackgroundMusicStartedInTab();
            hold();
            advance(1);
            const filters = context().filters.length;
            const timers = vi.getTimerCount();

            gesture();
            vi.advanceTimersByTime(0);
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().filters).toHaveLength(filters);
            expect(vi.getTimerCount()).toBe(timers);
        });

        it("waits for the first gesture, which resumes the context and builds once, when the browser refuses", () => {
            markMatrixBackgroundMusicStartedInTab();
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            hold();
            advance(2);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().filters).toHaveLength(0);
            expect(chirpSources()).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);

            FakeAudioContext.resumeSucceeds = true;
            gesture();
            vi.advanceTimersByTime(0);
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(context().state).toBe("running");
            expect(context().filters).toHaveLength(3);
            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("writes the mark once, however many ticks the session lives", () => {
            const setItem = vi.spyOn(Storage.prototype, "setItem");
            markMatrixBackgroundMusicStartedInTab();
            setItem.mockClear();

            hold();
            advance(3);

            expect(setItem.mock.calls.filter(([key]) => key.endsWith("Started"))).toHaveLength(1);
        });

        it("waits for the first gesture, and never throws, when the browser has no audio to make on arrival", () => {
            markMatrixBackgroundMusicStartedInTab();
            vi.stubGlobal("AudioContext", undefined);

            expect(() => hold()).not.toThrow();
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("makes nothing on arrival at the Sound Preference off, and starts on its turning on", () => {
            markMatrixBackgroundMusicStartedInTab();
            writeSound("off");
            hold();
            advance(2);

            expect(FakeAudioContext.instances).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);

            writeSound("on");
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("makes nothing on arrival in a hidden tab, and starts when it is shown", () => {
            markMatrixBackgroundMusicStartedInTab();
            setHidden(true);
            hold();
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(0);

            setHidden(false);
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("makes nothing on arrival while silence is requested, and starts when it is released", () => {
            markMatrixBackgroundMusicStartedInTab();
            const release = requestMatrixBackgroundMusicSilence();
            hold();
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(0);

            release();
            advance(1);

            expect(chirpSources().length).toBeGreaterThan(0);
        });

        it("restarts on a running context after it was stopped, still before any gesture", () => {
            markMatrixBackgroundMusicStartedInTab();
            hold();
            advance(1);
            writeSound("off");
            const before = chirpSources().length;

            writeSound("on");
            advance(1);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(chirpSources().length).toBeGreaterThan(before);
        });

        it("does nothing on arrival without the mark, with a context the browser would let run", () => {
            hold();
            advance(2);

            expect(FakeAudioContext.instances).toHaveLength(0);
            expect(vi.getTimerCount()).toBe(0);
        });

        it("does nothing on arrival where sessionStorage throws, so every load waits for a gesture", () => {
            vi.stubGlobal("sessionStorage", {
                getItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
                setItem: () => {
                    throw new DOMException("denied", "SecurityError");
                },
            });

            hold();
            advance(2);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("does not play the boom again on a page load of a tab that heard it, started on arrival or not", async () => {
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            const first = hold(bothFiles);
            gesture();
            await advanceAsync(5);
            expect(boomSources()).toHaveLength(1);
            await letGo(first);
            await advanceAsync(1);

            FakeAudioContext.reset();
            resetAudioEngine();
            serve({ room: { seconds: 40 }, boom: { seconds: 5 } });
            vi.resetModules();
            const reloaded = await import("./matrix-background-music-player");
            cleanups.push(reloaded.acquireMatrixBackgroundMusicPlayer(bothFiles));
            await advanceAsync(5);

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(boomSources()).toHaveLength(0);
            expect(sliceSources().length).toBeGreaterThan(0);
        });
    });
});
