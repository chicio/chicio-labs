/**
 * How a page asks for the Rain Sound without the visitor's switch:
 * - "auto": plays on its own only at effects and music, like everything continuous.
 * - "any-level": the visitor pressed Play, so it plays at any level.
 * - "paused": the visitor pressed Pause: this request asks for nothing and silences the Rain Sound on the page, even
 *   with its switch on.
 */
export type RainSoundRequestMode = "auto" | "any-level" | "paused";

export interface RainSoundRequest {
    setMode: (mode: RainSoundRequestMode) => void;
    release: () => void;
}

const requests = new Set<{ mode: RainSoundRequestMode }>();

const listeners = new Set<() => void>();

const notify = () => {
    listeners.forEach((listener) => listener());
};

/**
 * Asks the Rain Sound to play on this page without its switch, for as long as the returned request is not released (a
 * page whose mood it is, like the 404). It never writes the switch or the Sound Preference. The mode starts as "auto"
 * and changes in place, so going from auto to an explicit Play never restarts the sound. Releasing twice is safe.
 */
export const requestRainSound = (): RainSoundRequest => {
    const request: { mode: RainSoundRequestMode } = { mode: "auto" };
    let released = false;

    requests.add(request);
    notify();

    return {
        setMode: (mode) => {
            if (released || request.mode === mode) {
                return;
            }

            request.mode = mode;
            notify();
        },
        release: () => {
            if (released) {
                return;
            }

            released = true;
            requests.delete(request);
            notify();
        },
    };
};

export const isRainSoundRequested = (): boolean => [...requests].some(({ mode }) => mode !== "paused");

export const isRainSoundPausedByRequest = (): boolean => [...requests].some(({ mode }) => mode === "paused");

export const isRainSoundRequestedAtAnyLevel = (): boolean => [...requests].some(({ mode }) => mode === "any-level");

export const subscribeRainSoundRequest = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
