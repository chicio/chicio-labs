import {
    isMatrixBackgroundMusicSilenced,
    subscribeMatrixBackgroundMusicSilence,
} from "../state/matrix-background-music/matrix-background-music-silence";
import { readSound, soundChangeEvent } from "../state/sound/sound";
import { getAudioEngine, getEarlyAudioEngine } from "./audio-engine";
import type { AudioEngine } from "./audio-engine";
import { createCodeChirpGenerator } from "./code-chirps";
import { createRoomSlicer } from "./film-room";
import { createMatrixBackgroundMusicChain } from "./matrix-background-music-chain";
import type { MatrixBackgroundMusicChain } from "./matrix-background-music-chain";
import { loadMatrixBackgroundMusicClip } from "./matrix-background-music-clips";
import { shouldPlayMatrixBackgroundMusic } from "./matrix-background-music-gate";
import {
    hasMatrixBackgroundMusicBoomPlayed,
    hasMatrixBackgroundMusicStartedInTab,
    markMatrixBackgroundMusicStartedInTab,
    takeMatrixBackgroundMusicBoom,
} from "./matrix-background-music-tab";
import { createSeededRandom } from "./seeded-random";

/**
 * The two audio files of the Matrix Background Music, which the package does not ship: the host gives their URLs.
 * Both are optional.
 */
export interface MatrixBackgroundMusicFiles {
    /** The room from the film, played endlessly as overlapping slices. */
    room?: string;
    /** The film's opening boom, heard once per browser tab. */
    boom?: string;
}

const TICK_MS = 100;
const LOOKAHEAD = 0.3;
const BOOM_DEADLINE_MS = 3000;
const BOOM_LEAD = 0.05;
const ROOM_AFTER_BOOM = 3.2;

const activationEvents = ["keydown", "click", "pointerup", "touchend"] as const;

const randomSeed = () => Math.floor(Math.random() * 0x100000000);

const readGate = () => ({
    sound: readSound(),
    hidden: document.hidden,
    silenced: isMatrixBackgroundMusicSilenced(),
});

interface Session {
    chain: MatrixBackgroundMusicChain;
    timer: ReturnType<typeof setInterval>;
    deadline: ReturnType<typeof setTimeout> | null;
    alive: boolean;
    marked: boolean;
    room: AudioBuffer | null;
    roomStart: number;
    chirps: ReturnType<typeof createCodeChirpGenerator>;
    slicer: ReturnType<typeof createRoomSlicer>;
}

const runPlayer = (readFiles: () => MatrixBackgroundMusicFiles): (() => void) => {
    let session: Session | null = null;
    let waiting: { stop: () => void } | null = null;
    let buildTask: ReturnType<typeof setTimeout> | null = null;

    const tick = (engine: AudioEngine, current: Session) => {
        const { context } = engine;

        try {
            if (context.state !== "running") {
                return;
            }

            if (!current.marked) {
                current.marked = true;
                markMatrixBackgroundMusicStartedInTab();
            }

            const now = context.currentTime;

            current.chirps.packetsBetween(now, now + LOOKAHEAD).forEach((packet) => current.chain.playPacket(packet));

            if (current.room !== null) {
                const { room } = current;

                current.slicer
                    .slicesBetween(room.duration, Math.max(now, current.roomStart), now + LOOKAHEAD)
                    .forEach((slice) => current.chain.playSlice(room, slice));
            }
        } catch {
            // a context that cannot make sound stays silent
        }
    };

    const boomWithinDeadline = (current: Session, boom: Promise<AudioBuffer | null>) =>
        new Promise<AudioBuffer | null>((resolve) => {
            current.deadline = setTimeout(() => resolve(null), BOOM_DEADLINE_MS);
            boom.then((clip) => {
                if (current.deadline !== null) {
                    clearTimeout(current.deadline);
                    current.deadline = null;
                }

                resolve(clip);
            });
        });

    const loadFiles = (engine: AudioEngine, current: Session) => {
        const { context } = engine;
        const files = readFiles();
        const room = loadMatrixBackgroundMusicClip(context, files.room);
        const boom = hasMatrixBackgroundMusicBoomPlayed()
            ? Promise.resolve(null)
            : boomWithinDeadline(current, loadMatrixBackgroundMusicClip(context, files.boom));
        let boomAt: number | null = null;

        boom.then((clip) => {
            if (current.alive && clip !== null && context.state === "running" && takeMatrixBackgroundMusicBoom()) {
                boomAt = context.currentTime + BOOM_LEAD;
                current.chain.playBoom(clip, boomAt);
            }
        });
        Promise.all([boom, room]).then(([, clip]) => {
            if (current.alive && clip !== null) {
                current.roomStart = boomAt === null ? context.currentTime : boomAt + ROOM_AFTER_BOOM;
                current.room = clip;
            }
        });
    };

    const build = (engine: AudioEngine) => {
        try {
            const chain = createMatrixBackgroundMusicChain(engine);
            const current: Session = {
                chain,
                timer: setInterval(() => tick(engine, current), TICK_MS),
                deadline: null,
                alive: true,
                marked: false,
                room: null,
                roomStart: 0,
                chirps: createCodeChirpGenerator(createSeededRandom(randomSeed())),
                slicer: createRoomSlicer(createSeededRandom(randomSeed())),
            };

            session = current;
            loadFiles(engine, current);
            tick(engine, current);
        } catch {
            // a context that cannot make its chain stays silent
        }
    };

    const stopListening = () => {
        waiting?.stop();
        waiting = null;
    };

    const stopWaiting = () => {
        stopListening();

        if (buildTask !== null) {
            clearTimeout(buildTask);
            buildTask = null;
        }
    };

    const handleActivation = () => {
        const engine = getAudioEngine();

        if (engine === null) {
            return;
        }

        stopListening();
        buildTask = setTimeout(() => {
            buildTask = null;

            if (shouldPlayMatrixBackgroundMusic(readGate())) {
                build(engine);
            }
        }, 0);
    };

    const waitForActivation = () => {
        if (waiting !== null) {
            return;
        }

        activationEvents.forEach((type) => window.addEventListener(type, handleActivation, true));
        waiting = {
            stop: () => activationEvents.forEach((type) => window.removeEventListener(type, handleActivation, true)),
        };
    };

    const engineOnArrival = (): AudioEngine | null => {
        if (!hasMatrixBackgroundMusicStartedInTab()) {
            return null;
        }

        const engine = getEarlyAudioEngine();

        return engine !== null && engine.context.state === "running" ? engine : null;
    };

    const begin = () => {
        const engine = getAudioEngine() ?? engineOnArrival();

        if (engine === null) {
            waitForActivation();

            return;
        }

        stopListening();

        if (buildTask === null) {
            build(engine);
        }
    };

    const end = () => {
        stopWaiting();

        if (session === null) {
            return;
        }

        const ended = session;
        session = null;
        ended.alive = false;
        clearInterval(ended.timer);

        if (ended.deadline !== null) {
            clearTimeout(ended.deadline);
        }

        ended.chain.stop();
    };

    const update = () => {
        if (shouldPlayMatrixBackgroundMusic(readGate())) {
            if (session === null) {
                begin();
            }
        } else {
            end();
        }
    };

    const unsubscribers = [subscribeMatrixBackgroundMusicSilence(update)];
    window.addEventListener(soundChangeEvent, update);
    document.addEventListener("visibilitychange", update);
    update();

    return () => {
        unsubscribers.forEach((unsubscribe) => unsubscribe());
        window.removeEventListener(soundChangeEvent, update);
        document.removeEventListener("visibilitychange", update);
        end();
    };
};

let holders = 0;
let stopPlayer: (() => void) | null = null;
let files: MatrixBackgroundMusicFiles = {};

/**
 * Keeps the one Matrix Background Music of the page alive for as long as at least one holder (the host's root, once)
 * has not released it, and tells it where its room and its opening boom are. However many hold it there is a single
 * player: it plays only while the Sound Preference is on, the tab is visible and nothing has asked for silence, and it
 * stops when any of these ends. In a tab it first starts at the visitor's first gesture, and nothing is created or
 * fetched before it. Once it has started in a tab, a later page load of that tab tries to start it on arrival: it makes
 * the shared engine's context at once, and if the browser lets it run (Chromium does after an interaction on the same
 * site) the music starts with no gesture, otherwise it waits for the first gesture as on a first landing. The files are
 * fetched only once the music starts, and a missing or undecodable one is simply left out. The opening boom is heard
 * once per tab: it is marked as played only when it starts to play, so a start that never plays it leaves it to the
 * next one. A release that leaves no holder stops the player only after the current commit, so a holder that unmounts
 * and mounts again together (a remount) keeps the same session. Releasing twice is safe.
 */
export const acquireMatrixBackgroundMusicPlayer = (next: MatrixBackgroundMusicFiles = {}): (() => void) => {
    let released = false;

    files = { ...next };
    holders += 1;

    if (stopPlayer === null) {
        stopPlayer = runPlayer(() => files);
    }

    return () => {
        if (released) {
            return;
        }

        released = true;
        holders -= 1;

        queueMicrotask(() => {
            if (holders === 0) {
                stopPlayer?.();
                stopPlayer = null;
            }
        });
    };
};
