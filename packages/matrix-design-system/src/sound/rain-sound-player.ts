import {
    isRainSoundPausedByRequest,
    isRainSoundRequested,
    isRainSoundRequestedAtAnyLevel,
    subscribeRainSoundRequest,
} from "../state/rain-sound/rain-sound-request";
import { isRainSoundSilenced, subscribeRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { isRainFalling, readFallingRain, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { rainSoundChangeEvent, readRainSound } from "../state/rain-sound/rain-sound";
import { readSound, soundChangeEvent } from "../state/sound/sound";
import { getAudioEngine } from "./audio-engine";
import type { AudioEngine } from "./audio-engine";
import { createRainNoteGenerator, echoDelaySeconds } from "./rain-notes";
import { createRainSoundChain } from "./rain-sound-chain";
import type { RainSoundChain } from "./rain-sound-chain";
import { shouldPlayRainSound } from "./rain-sound-gate";
import { createSeededRandom } from "./seeded-random";

const TICK_MS = 200;
const LOOKAHEAD = 0.6;

const randomSeed = () => Math.floor(Math.random() * 0x100000000);

const readGate = () => ({
    switchedOn: readRainSound(),
    paused: isRainSoundPausedByRequest(),
    requested: isRainSoundRequested(),
    requestedAtAnyLevel: isRainSoundRequestedAtAnyLevel(),
    level: readSound(),
    hidden: document.hidden,
    falling: isRainFalling(),
    silenced: isRainSoundSilenced(),
});

const runPlayer = (): (() => void) => {
    const generator = createRainNoteGenerator(createSeededRandom(randomSeed()));
    let session: { chain: RainSoundChain; timer: ReturnType<typeof setInterval> } | null = null;
    let echoDelay = 0;

    const tick = (engine: AudioEngine, chain: RainSoundChain) => {
        const { context } = engine;

        try {
            if (context.state !== "running") {
                return;
            }

            const input = readFallingRain();

            if (input === null) {
                return;
            }

            const delay = echoDelaySeconds(input.stepRate);

            if (delay !== echoDelay) {
                echoDelay = delay;
                chain.setEchoDelay(delay);
            }

            generator
                .notesBetween(input, context.currentTime, context.currentTime + LOOKAHEAD)
                .forEach((note) => chain.play(note));
        } catch {
            // a context that cannot make sound stays silent
        }
    };

    const begin = () => {
        const engine = getAudioEngine();

        if (engine === null) {
            return;
        }

        try {
            echoDelay = echoDelaySeconds(readFallingRain()?.stepRate ?? Number.NaN);
            const chain = createRainSoundChain(engine, echoDelay);
            session = { chain, timer: setInterval(() => tick(engine, chain), TICK_MS) };
            tick(engine, chain);
        } catch {
            // a context that cannot make its chain stays silent
        }
    };

    const end = () => {
        if (session === null) {
            return;
        }

        const { chain, timer } = session;
        session = null;
        clearInterval(timer);
        chain.stop();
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

    const unsubscribers = [
        subscribeRainFalling(update),
        subscribeRainSoundSilence(update),
        subscribeRainSoundRequest(update),
    ];
    window.addEventListener(soundChangeEvent, update);
    window.addEventListener(rainSoundChangeEvent, update);
    document.addEventListener("visibilitychange", update);
    update();

    return () => {
        unsubscribers.forEach((unsubscribe) => unsubscribe());
        window.removeEventListener(soundChangeEvent, update);
        window.removeEventListener(rainSoundChangeEvent, update);
        document.removeEventListener("visibilitychange", update);
        end();
    };
};

let holders = 0;
let stopPlayer: (() => void) | null = null;

/**
 * Keeps the one Rain Sound of the page alive for as long as at least one holder (a mounted `MatrixRain`) has not
 * released it. However many hold it there is a single player: it plays only while the Rain Sound is wanted (its switch
 * is on, or a page requested it), the Sound Preference is effects and music (unless the visitor pressed Play on a page
 * that requested it), the tab is visible, some rain is falling and nothing has asked for silence, and it stops when any
 * of these ends. Releasing twice is safe.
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
