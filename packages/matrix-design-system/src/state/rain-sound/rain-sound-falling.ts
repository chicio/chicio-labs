/**
 * What the Rain Sound follows: the speed, Density and Columns of the rain that is falling.
 * `stepRate` is in Steps per second; `density` is the per-Step chance a Column waits instead of respawning (higher is
 * sparser); `columns` is how many Columns fit across the rain.
 */
export interface RainSoundInput {
    stepRate: number;
    density: number;
    columns: number;
}

type RainReader = () => RainSoundInput;

const readers: RainReader[] = [];

const listeners = new Set<() => void>();

const notify = () => {
    listeners.forEach((listener) => listener());
};

/**
 * Tells the Rain Sound that some `MatrixRain` is falling, for as long as the returned release is not called. `read`
 * is asked for the rain's current speed, Density and Columns whenever the sound wants them, so a resize needs no
 * report. Several instances may fall at once; the most recent one gives the sound its shape. Releasing twice is safe.
 */
export const reportRainFalling = (read: RainReader): (() => void) => {
    let released = false;

    readers.push(read);
    notify();

    return () => {
        if (released) {
            return;
        }

        released = true;
        readers.splice(readers.indexOf(read), 1);
        notify();
    };
};

export const isRainFalling = (): boolean => readers.length > 0;

export const readFallingRain = (): RainSoundInput | null => {
    const latest = readers[readers.length - 1];

    return latest === undefined ? null : latest();
};

export const subscribeRainFalling = (listener: () => void): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};
