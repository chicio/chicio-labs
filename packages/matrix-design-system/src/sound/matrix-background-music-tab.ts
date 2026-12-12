const BOOM_PLAYED_KEY = "fabrizioduroni_matrixBackgroundMusicBoomPlayed";
const STARTED_KEY = "fabrizioduroni_matrixBackgroundMusicStarted";

let boomPlayedInThisPage = false;

const isMarked = (key: string): boolean => {
    try {
        return sessionStorage.getItem(key) !== null;
    } catch {
        return false;
    }
};

const mark = (key: string) => {
    try {
        sessionStorage.setItem(key, "true");
    } catch {
        // without sessionStorage a tab remembers nothing
    }
};

/**
 * Whether the Matrix Background Music has already started in this browser tab, so that a later page load in it may try
 * to start the music on arrival instead of waiting for a gesture. A tab remembers it in sessionStorage; where that is
 * unavailable or throws, nothing is remembered and every page load waits for its first gesture.
 */
export const hasMatrixBackgroundMusicStartedInTab = (): boolean => isMarked(STARTED_KEY);

/** Remembers that the Matrix Background Music has started in this tab. Never throws. */
export const markMatrixBackgroundMusicStartedInTab = () => {
    mark(STARTED_KEY);
};

/** Whether the opening boom has already been heard in this tab, or in this page where sessionStorage is not there. */
export const hasMatrixBackgroundMusicBoomPlayed = (): boolean => boomPlayedInThisPage || isMarked(BOOM_PLAYED_KEY);

/**
 * The one check-and-set that decides who plays the opening boom: `true` for the first caller in a tab, `false` for
 * every later one, so a tab hears the boom exactly once. The caller takes it only at the moment the boom starts to
 * play, on a running context, never when it is merely fetched or decoding: a start that never plays it leaves it for
 * the next one, on this page or on a later page of the tab. Where sessionStorage is unavailable or throws it is once
 * per page load.
 */
export const takeMatrixBackgroundMusicBoom = (): boolean => {
    if (hasMatrixBackgroundMusicBoomPlayed()) {
        return false;
    }

    boomPlayedInThisPage = true;
    mark(BOOM_PLAYED_KEY);

    return true;
};

/** Forgets what this page itself knows of the boom, for tests: the real page keeps it for as long as it lives. */
export const resetMatrixBackgroundMusicTabMarks = () => {
    boomPlayedInThisPage = false;
};
