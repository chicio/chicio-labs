/**
 * Plays the swirl's sound effect once. The file is supplied separately and may be missing: a failed
 * load or a rejected `play()` leaves the Threshold silent and never throws. Returns what stops it.
 */
export const playSwirlSound = (url: string): (() => void) => {
    try {
        const audio = new Audio(url);

        audio.addEventListener("error", () => {});
        void Promise.resolve(audio.play()).catch(() => {});

        return () => {
            audio.pause();
        };
    } catch {
        return () => {};
    }
};
