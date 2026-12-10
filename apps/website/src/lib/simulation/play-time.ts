const collectionStart = new Date(1992, 0, 1, 0, 0, 0);

const twoDigits = (value: number): string => String(value).padStart(2, "0");

/** The Time window: `hhhhhh:mm:ss` elapsed since the collection started, on 1992-01-01 local time. */
export const formatPlayTime = (now: Date): string => {
    const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - collectionStart.getTime()) / 1000));
    const hours = Math.floor(elapsedSeconds / 3600);
    const minutes = Math.floor((elapsedSeconds % 3600) / 60);
    const seconds = elapsedSeconds % 60;

    return `${String(hours).padStart(6, "0")}:${twoDigits(minutes)}:${twoDigits(seconds)}`;
};
