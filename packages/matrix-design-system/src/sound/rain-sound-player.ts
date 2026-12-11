import { isRainSoundSilenced, subscribeRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { isRainFalling, readFallingRain, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { readRainSoundFiles } from "../state/rain-sound/rain-sound-files";
import { readSound, soundChangeEvent } from "../state/sound/sound";
import { getAudioEngine } from "./audio-engine";
import type { AudioEngine } from "./audio-engine";
import { createRainChirpGenerator } from "./rain-chirps";
import { rainIntensity } from "./rain-intensity";
import { createRoomSlicer } from "./rain-room";
import { claimRainSoundBoom, loadRainSoundClip } from "./rain-sound-clips";
import { createRainSoundChain } from "./rain-sound-chain";
import type { RainSoundChain } from "./rain-sound-chain";
import { shouldPlayRainSound } from "./rain-sound-gate";
import { createSeededRandom } from "./seeded-random";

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
    falling: isRainFalling(),
    silenced: isRainSoundSilenced(),
});

interface Session {
    chain: RainSoundChain;
    timer: ReturnType<typeof setInterval>;
    deadline: ReturnType<typeof setTimeout> | null;
    alive: boolean;
    room: AudioBuffer | null;
    roomStart: number;
    chirps: ReturnType<typeof createRainChirpGenerator>;
    slicer: ReturnType<typeof createRoomSlicer>;
}

const runPlayer = (): (() => void) => {
    let session: Session | null = null;
    let waiting: { stop: () => void } | null = null;
    let buildTask: ReturnType<typeof setTimeout> | null = null;
    let intensity = 0;

    const tick = (engine: AudioEngine, current: Session) => {
        const { context } = engine;

        try {
            if (context.state !== "running") {
                return;
            }

            const input = readFallingRain();

            if (input === null) {
                return;
            }

            const now = context.currentTime;
            const next = rainIntensity(input);

            if (next !== intensity) {
                intensity = next;
                current.chain.setIntensity(next);
            }

            current.chirps
                .packetsBetween(input, now, now + LOOKAHEAD)
                .forEach((packet) => current.chain.playPacket(packet));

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
        const files = readRainSoundFiles();
        const room = loadRainSoundClip(context, files.room);
        const boom = claimRainSoundBoom()
            ? boomWithinDeadline(current, loadRainSoundClip(context, files.boom))
            : Promise.resolve(null);
        let boomAt: number | null = null;

        boom.then((clip) => {
            if (current.alive && clip !== null) {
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
            const input = readFallingRain();

            intensity = rainIntensity(input ?? { stepRate: Number.NaN, density: Number.NaN, columns: Number.NaN });

            const chain = createRainSoundChain(engine, intensity);
            const current: Session = {
                chain,
                timer: setInterval(() => tick(engine, current), TICK_MS),
                deadline: null,
                alive: true,
                room: null,
                roomStart: 0,
                chirps: createRainChirpGenerator(createSeededRandom(randomSeed())),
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

            if (shouldPlayRainSound(readGate())) {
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

    const begin = () => {
        const engine = getAudioEngine();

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
        if (shouldPlayRainSound(readGate())) {
            if (session === null) {
                begin();
            }
        } else {
            end();
        }
    };

    const unsubscribers = [subscribeRainFalling(update), subscribeRainSoundSilence(update)];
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

/**
 * Keeps the one Rain Sound of the page alive for as long as at least one holder (a mounted `MatrixRain`) has not
 * released it. However many hold it there is a single player: it plays only while the Sound Preference is on, the tab is
 * visible, some rain is falling and nothing has asked for silence, and it stops when any of these ends. Releasing twice is safe.
 */
export const acquireRainSoundPlayer = (): (() => void) => {
    let released = false;

    holders += 1;

    if (holders === 1) {
        stopPlayer = runPlayer();
    }

    return () => {
        if (released) {
            return;
        }

        released = true;
        holders -= 1;

        if (holders === 0) {
            stopPlayer?.();
            stopPlayer = null;
        }
    };
};
