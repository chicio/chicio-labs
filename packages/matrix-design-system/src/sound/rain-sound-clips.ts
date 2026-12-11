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
 * Fetches and decodes one of the Rain Sound's audio files. Each URL is asked for at most once in the life of the page,
 * and its answer is kept: a file that is not given, is not found, is refused or aborted by the network, or cannot be
 * decoded answers `null` for good (no error, no retry), and the Rain Sound goes on without it. Never rejects.
 */
export const loadRainSoundClip = (context: AudioContext, url: string | undefined): Promise<AudioBuffer | null> => {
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
 * The opening boom is heard once per page load, at the Rain Sound's first start: the first caller gets `true`, every
 * later one (a restart, another page with rain) gets `false`.
 */
export const claimRainSoundBoom = (): boolean => {
    const first = !boomClaimed;

    boomClaimed = true;

    return first;
};

/** Forgets every file and the boom, for tests: the real page keeps them for as long as it lives. */
export const resetRainSoundClips = () => {
    clips.clear();
    boomClaimed = false;
};
