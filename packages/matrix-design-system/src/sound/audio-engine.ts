const MASTER_GAIN = 0.8;

type AudioContextConstructor = new () => AudioContext;

export interface AudioEngine {
    context: AudioContext;
    output: GainNode;
}

let engine: AudioEngine | null = null;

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

const unlockEvents = ["pointerdown", "keydown"] as const;

/**
 * Browsers start an audio context suspended until the visitor has clicked or pressed a key. The first such gesture
 * resumes it; once it is running the listeners are gone.
 */
const unlockOnFirstGesture = (context: AudioContext) => {
    const handleGesture = () => {
        try {
            Promise.resolve(context.resume())
                .then(() => {
                    if (context.state === "running") {
                        removeListeners();
                    }
                })
                .catch(() => {});
        } catch {
            removeListeners();
        }
    };

    const removeListeners = () => {
        unlockEvents.forEach((type) => window.removeEventListener(type, handleGesture, true));
    };

    unlockEvents.forEach((type) => window.addEventListener(type, handleGesture, true));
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
        unlockOnFirstGesture(context);
        engine = { context, output };

        return engine;
    } catch {
        return null;
    }
};

/** Forgets the engine, for tests: the real page keeps its one context for as long as it lives. */
export const resetAudioEngine = () => {
    engine = null;
};
