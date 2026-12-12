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

const userActivation = (): { hasBeenActive: boolean } | undefined => {
    if (typeof navigator === "undefined") {
        return undefined;
    }

    return (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
};

const resumeQuietly = (context: AudioContext) => {
    try {
        Promise.resolve(context.resume()).catch(() => {});
    } catch {
        // a context that cannot resume stays silent
    }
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

        resumeQuietly(context);
    };

    activationEvents.forEach((type) => window.addEventListener(type, handleActivation, true));
};

const hasBeenActivated = (): boolean => {
    const activation = userActivation();

    return activation === undefined || activation.hasBeenActive;
};

const createEngine = (resumeAlways: boolean): AudioEngine | null => {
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

        if ((resumeAlways || userActivation() !== undefined) && context.state !== "running") {
            resumeQuietly(context);
        }

        engine = { context, output };

        return engine;
    } catch {
        return null;
    }
};

/**
 * The one audio engine of the page: a single lazily created audio context with a master gain. Nothing is created on the
 * server, before something asks for a sound, in a browser without Web Audio, or before the visitor's first gesture
 * (`navigator.userActivation.hasBeenActive`, which stays true for the rest of the visit): until then it gives nothing,
 * so the page logs no "AudioContext was not allowed to start" and pays for no sound nobody can hear. That holds for an
 * engine that already exists too, one {@link getEarlyAudioEngine} made before the first gesture: a caller of this one
 * (the Terminal's sounds) still gets nothing until the page has had its gesture. A context created after that gesture
 * is resumed on the spot, which WebKit needs inside the gesture itself. A browser without `navigator.userActivation`
 * gets its context on the first request. A closed context gives nothing either. Never throws.
 */
export const getAudioEngine = (): AudioEngine | null => {
    if (engine !== null) {
        return engine.context.state === "closed" || !hasBeenActivated() ? null : engine;
    }

    if (!hasBeenActivated()) {
        return null;
    }

    return createEngine(false);
};

/**
 * The same one engine, asked for before the visitor's first gesture on this page. Only the Matrix Background Music
 * asks, and only in a tab where it has already started: a browser may then let this page's context run at once
 * (Chromium does after an interaction on the same site), and where it does not the context stays suspended, a gesture
 * resumes it, and the music waits for that. It creates the context, resumes it and gives it back whatever its state,
 * so the caller checks `context.state`. Nothing but the music should call it: a first landing must create nothing
 * before a gesture, so the page logs no "AudioContext was not allowed to start". Null on the server, without Web
 * Audio or once the context is closed. Never throws.
 */
export const getEarlyAudioEngine = (): AudioEngine | null => {
    if (engine !== null) {
        return engine.context.state === "closed" ? null : engine;
    }

    return createEngine(true);
};

/** Forgets the engine, for tests: the real page keeps its one context for as long as it lives. */
export const resetAudioEngine = () => {
    engine = null;
};
