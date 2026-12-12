let pauseRequests = 0;

const listeners = new Set<() => void>();

const notify = () => {
    listeners.forEach((listener) => listener());
};

/**
 * Asks every `MatrixRain` to stop rendering, for as long as something else completely covers the page (a full-screen
 * overlay, say). Returns the release function; releasing twice never takes another request's pause away.
 */
export const requestMatrixRainPause = (): (() => void) => {
    let released = false;

    pauseRequests += 1;
    notify();

    return () => {
        if (released) {
            return;
        }

        released = true;
        pauseRequests -= 1;
        notify();
    };
};

export const isMatrixRainPaused = (): boolean => pauseRequests > 0;

export const subscribeMatrixRainPause = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
