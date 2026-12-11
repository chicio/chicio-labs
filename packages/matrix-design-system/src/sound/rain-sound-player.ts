import { isRainSoundSilenced, subscribeRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { isRainFalling, readFallingRain, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { readSound, soundChangeEvent } from "../state/sound/sound";
import { getAudioEngine } from "./audio-engine";
import type { AudioEngine } from "./audio-engine";
import { createRainDropGenerator, rainIntensity } from "./rain-drops";
import { getRainNoise } from "./rain-noise";
import { createRainSoundChain } from "./rain-sound-chain";
import type { RainSoundChain } from "./rain-sound-chain";
import { shouldPlayRainSound } from "./rain-sound-gate";
import { createSeededRandom } from "./seeded-random";

const TICK_MS = 100;
const LOOKAHEAD = 0.3;

const activationEvents = ["keydown", "click", "pointerup", "touchend"] as const;

const randomSeed = () => Math.floor(Math.random() * 0x100000000);

const readGate = () => ({
    sound: readSound(),
    hidden: document.hidden,
    falling: isRainFalling(),
    silenced: isRainSoundSilenced(),
});

const runPlayer = (): (() => void) => {
    const generator = createRainDropGenerator(createSeededRandom(randomSeed()));
    let session: { chain: RainSoundChain; timer: ReturnType<typeof setInterval> } | null = null;
    let waiting: { stop: () => void } | null = null;
    let buildTask: ReturnType<typeof setTimeout> | null = null;
    let intensity = 0;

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

            const current = rainIntensity(input);

            if (current !== intensity) {
                intensity = current;
                chain.setIntensity(current);
            }

            generator
                .dropsBetween(input, context.currentTime, context.currentTime + LOOKAHEAD)
                .forEach((drop) => chain.play(drop));
        } catch {
            // a context that cannot make sound stays silent
        }
    };

    const build = (engine: AudioEngine) => {
        try {
            const input = readFallingRain();

            intensity = rainIntensity(input ?? { stepRate: Number.NaN, density: Number.NaN, columns: Number.NaN });

            const chain = createRainSoundChain(engine, getRainNoise(engine.context, randomSeed()), intensity);

            session = { chain, timer: setInterval(() => tick(engine, chain), TICK_MS) };
            tick(engine, chain);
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
