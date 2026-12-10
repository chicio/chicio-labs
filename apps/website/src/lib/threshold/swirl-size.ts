export interface SwirlSize {
    width: number;
    height: number;
}

/** The swirl is drawn at this fraction of the device-pixel size and scaled up by CSS: it is a blur of motion. */
export const swirlResolutionScale = 0.5;

/** Above this many device pixels per CSS pixel the swirl gains nothing, so it stops asking for more. */
export const maxSwirlPixelRatio = 2;

/**
 * The backing store of the swirl for a rain canvas of `rain` pixels drawn at `devicePixelRatio`:
 * the CSS size of the viewport times min(devicePixelRatio, 2) times one half, never below one pixel.
 */
export const swirlSizeFor = (rain: SwirlSize, devicePixelRatio: number): SwirlSize => {
    const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
    const scale = (Math.min(ratio, maxSwirlPixelRatio) * swirlResolutionScale) / ratio;

    return {
        width: Math.max(1, Math.round(rain.width * scale)),
        height: Math.max(1, Math.round(rain.height * scale)),
    };
};
