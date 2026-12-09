import { useSyncExternalStore } from "react";
import { hasChosenSound, readSound, soundChangeEvent } from "../state/sound/sound";

const subscribe = (callback: () => void) => {
    if (typeof window === "undefined") {
        return () => {};
    }

    window.addEventListener(soundChangeEvent, callback);

    return () => {
        window.removeEventListener(soundChangeEvent, callback);
    };
};

/**
 * React hook to subscribe to the Sound Preference using useSyncExternalStore.
 * Returns "off", "effects" or "effects-and-music".
 *
 * SSR: defaults to "off", so no sound is ever promised before the browser has been asked.
 */
export const useSoundStore = () => useSyncExternalStore(subscribe, readSound, () => "off" as const);

/**
 * True once the visitor has chosen a Sound Preference, even when the choice was "off".
 * SSR: defaults to false.
 */
export const useHasChosenSound = () => useSyncExternalStore(subscribe, hasChosenSound, () => false);
