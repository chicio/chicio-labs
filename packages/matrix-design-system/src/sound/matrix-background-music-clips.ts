const BOOM_PLAYED_KEY = "fabrizioduroni_matrixBackgroundMusicBoomPlayed";

const clips = new Map<string, Promise<AudioBuffer | null>>();
let boomClaimed = false;

const fetchAndDecode = async (context: AudioContext, url: string): Promise<AudioBuffer | null> => {
    try {
        const response = await fetch(url);

        if (!response.ok) {
            return null;
        }

        return await context.decodeAudioData(await response.arrayBuffer());
    } catch {
        return null;
    }
};

/**
 * Fetches and decodes one of the Matrix Background Music's audio files. Each URL is asked for at most once in the life
 * of the page, and its answer is kept: a file that is not given, is not found, is refused or aborted by the network, or
 * cannot be decoded answers `null` for good (no error, no retry), and the music goes on without it. Never rejects.
 */
export const loadMatrixBackgroundMusicClip = (
    context: AudioContext,
    url: string | undefined,
): Promise<AudioBuffer | null> => {
    if (url === undefined || url === "") {
        return Promise.resolve(null);
    }

    const known = clips.get(url);

    if (known !== undefined) {
        return known;
    }

    const pending = fetchAndDecode(context, url);

    clips.set(url, pending);

    return pending;
};

/**
 * The opening boom is heard once per browser tab, at the music's first start: the first caller in a tab gets `true`,
 * every later one (a restart, a reload, a link that loads a whole page again) gets `false`. A tab remembers it in
 * sessionStorage; where that is unavailable or throws, it is once per page load instead.
 */
export const claimMatrixBackgroundMusicBoom = (): boolean => {
    if (boomClaimed) {
        return false;
    }

    boomClaimed = true;

    try {
        if (sessionStorage.getItem(BOOM_PLAYED_KEY) !== null) {
            return false;
        }

        sessionStorage.setItem(BOOM_PLAYED_KEY, "true");
    } catch {
        // without sessionStorage the boom is once per page load
    }

    return true;
};

/**
 * Forgets every file and the page's own claim of the boom, for tests: the real page keeps them for as long as it lives.
 */
export const resetMatrixBackgroundMusicClips = () => {
    clips.clear();
    boomClaimed = false;
};
