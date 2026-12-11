const MASTER_GAIN = 0.8;

type AudioContextConstructor = new () => AudioContext;

export interface AudioEngine {
    context: AudioContext;
    output: GainNode;
}

let engine: AudioEngine | null = null;

const runningListeners = new Set<() => void>();

const notifyRunning = () => {
    runningListeners.forEach((listener) => listener());
};

const audioContextConstructor = (): AudioContextConstructor | undefined => {
    if (typeof window === "undefined") {
        return undefined;
    }

    const scoped = window as unknown as {
        AudioContext?: AudioContextConstructor;
        webkitAudioContext?: AudioContextConstructor;
    };

    return scoped.AudioContext ?? scoped.webkitAudioContext;
};

const activationEvents = ["keydown", "click", "pointerup", "touchend"] as const;

/**
 * A browser lets an audio context run only after a real user activation: a key press, a click, or the end of a tap (a
 * touch `pointerdown` is not one in WebKit, so it is never listened to). Every activation resumes a context that is
 * not running, a suspended one or one the browser interrupted (a phone call, a locked screen) alike, and not only the
 * first one: the context can stop again, and the next click or key brings it back. The listeners stay for the life of
 * the page, and are dropped only if the context is closed.
 */
const resumeOnActivation = (context: AudioContext) => {
    const handleActivation = () => {
        const state: string = context.state;

        if (state === "running") {
            return;
        }

        if (state === "closed") {
            activationEvents.forEach((type) => window.removeEventListener(type, handleActivation, true));

            return;
        }

        try {
            Promise.resolve(context.resume()).catch(() => {});
        } catch {
            // a context that cannot resume stays silent
        }
    };

    activationEvents.forEach((type) => window.addEventListener(type, handleActivation, true));
};

/**
 * The one audio engine of the page: a single lazily created audio context with a master gain. Nothing is created on the
 * server, before something asks for a sound, or in a browser without Web Audio; a closed context gives nothing either.
 * Never throws.
 */
export const getAudioEngine = (): AudioEngine | null => {
    if (engine !== null) {
        return engine.context.state === "closed" ? null : engine;
    }

    const AudioContextClass = audioContextConstructor();

    if (AudioContextClass === undefined) {
        return null;
    }

    try {
        const context = new AudioContextClass();
        const output = context.createGain();
        output.gain.value = MASTER_GAIN;
        output.connect(context.destination);
        resumeOnActivation(context);
        context.addEventListener("statechange", notifyRunning);
        engine = { context, output };
        notifyRunning();

        return engine;
    } catch {
        return null;
    }
};

/** Whether the page's audio context is running: false before the browser has let audio start (no click yet). */
export const isAudioRunning = (): boolean => engine !== null && engine.context.state === "running";

/** Tells `listener` whenever the audio context is created or changes state (running, suspended, interrupted, closed). */
export const subscribeAudioRunning = (listener: () => void): (() => void) => {
    runningListeners.add(listener);

    return () => {
        runningListeners.delete(listener);
    };
};

/** Forgets the engine, for tests: the real page keeps its one context for as long as it lives. */
export const resetAudioEngine = () => {
    engine = null;
};
