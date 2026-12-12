let silenceRequests = 0;

const listeners = new Set<() => void>();

const notify = () => {
    listeners.forEach((listener) => listener());
};

/**
 * Asks the Matrix Background Music to stay silent for as long as something else owns the sound of the page (an Easter
 * Egg's film clip, say). Returns the release function; releasing twice never takes another request's silence away.
 */
export const requestMatrixBackgroundMusicSilence = (): (() => void) => {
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

export const isMatrixBackgroundMusicSilenced = (): boolean => silenceRequests > 0;

export const subscribeMatrixBackgroundMusicSilence = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
