let silenceRequests = 0;

const listeners = new Set<() => void>();

const notify = () => {
    listeners.forEach((listener) => listener());
};

/**
 * Asks the Rain Sound to stay silent for as long as something else owns the sound of the page (an Easter Egg's film
 * clip, say). Returns the release function; releasing twice never takes another request's silence away.
 */
export const requestRainSoundSilence = (): (() => void) => {
    let released = false;

    silenceRequests += 1;
    notify();

    return () => {
        if (released) {
            return;
        }

        released = true;
        silenceRequests -= 1;
        notify();
    };
};

export const isRainSoundSilenced = (): boolean => silenceRequests > 0;

export const subscribeRainSoundSilence = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
