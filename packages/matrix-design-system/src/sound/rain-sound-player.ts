import { isRainSoundSilenced, subscribeRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { isRainFalling, readFallingRain, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { rainSoundChangeEvent, readRainSound } from "../state/rain-sound/rain-sound";
import { readSound, soundChangeEvent } from "../state/sound/sound";
import { getAudioEngine } from "./audio-engine";
import type { AudioEngine } from "./audio-engine";
import { createRainNoteGenerator } from "./rain-notes";
import type { RainNote } from "./rain-notes";
import { shouldPlayRainSound } from "./rain-sound-gate";
import { createSeededRandom } from "./seeded-random";

const TICK_MS = 200;
const LOOKAHEAD = 0.6;
const FADE_OUT_SECONDS = 0.05;
const ATTACK = 0.01;
const SILENT = 0.0001;

const scheduleNote = (engine: AudioEngine, bus: GainNode, note: RainNote) => {
    const { context } = engine;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    const end = note.time + note.duration;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(note.frequency, note.time);
    panner.pan.value = note.pan;
    gain.gain.setValueAtTime(SILENT, note.time);
    gain.gain.linearRampToValueAtTime(note.gain, note.time + ATTACK);
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(bus);
    oscillator.onended = () => {
        panner.disconnect();
    };
    oscillator.start(note.time);
    oscillator.stop(end + ATTACK);
};

const randomSeed = () => Math.floor(Math.random() * 0x100000000);

const readGate = () => ({
    switchedOn: readRainSound(),
    level: readSound(),
    hidden: typeof document !== "undefined" && document.hidden,
    falling: isRainFalling(),
    silenced: isRainSoundSilenced(),
});

const runPlayer = (): (() => void) => {
    const generator = createRainNoteGenerator(createSeededRandom(randomSeed()));
    let session: { engine: AudioEngine; bus: GainNode; timer: ReturnType<typeof setInterval> } | null = null;

    const tick = () => {
        if (session === null) {
            return;
        }

        const { engine, bus } = session;
        const { context } = engine;

        try {
            if (context.state !== "running") {
                return;
            }

            const input = readFallingRain();

            if (input === null) {
                return;
            }

            generator
                .notesBetween(input, context.currentTime, context.currentTime + LOOKAHEAD)
                .forEach((note) => scheduleNote(engine, bus, note));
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
            const bus = engine.context.createGain();
            bus.connect(engine.output);
            session = { engine, bus, timer: setInterval(tick, TICK_MS) };
            tick();
        } catch {
            session = null;
        }
    };

    const end = () => {
        if (session === null) {
            return;
        }

        const { engine, bus, timer } = session;
        session = null;
        clearInterval(timer);

        try {
            const now = engine.context.currentTime;
            bus.gain.cancelScheduledValues(now);
            bus.gain.setTargetAtTime(0, now, FADE_OUT_SECONDS);
            setTimeout(() => bus.disconnect(), 1000);
        } catch {
            // nothing to fade
        }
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
 * released it. However many hold it there is a single player: it plays only while the Rain Sound's switch is on, the
 * Sound Preference is effects and music, the tab is visible, some rain is falling and nothing has asked for silence,
 * and it stops when any of these ends. Releasing twice is safe.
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
