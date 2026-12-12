import { resetMatrixBackgroundMusicTabMarks } from "./matrix-background-music-tab";

const clips = new Map<string, Promise<AudioBuffer | null>>();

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
 * Forgets every file and what the page itself knows of the boom, for tests: the real page keeps them for as long as it
 * lives.
 */
export const resetMatrixBackgroundMusicClips = () => {
    clips.clear();
    resetMatrixBackgroundMusicTabMarks();
};
