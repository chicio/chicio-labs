import { useSyncExternalStore } from "react";
import { hasChosenSound, readSound, soundChangeEvent } from "../state/sound/sound";

const subscribe = (callback: () => void) => {
    window.addEventListener(soundChangeEvent, callback);

    return () => {
        window.removeEventListener(soundChangeEvent, callback);
    };
};

/**
 * React hook to subscribe to the Sound Preference using useSyncExternalStore.
 * Returns "on" or "off".
 *
 * On until the visitor chooses. SSR: "off", so the server promises no sound; the first client render reads the real
 * preference.
 */
export const useSoundStore = () => useSyncExternalStore(subscribe, readSound, () => "off" as const);

/**
 * True once the visitor has chosen a Sound Preference, even when the choice was "off".
 * SSR: defaults to false.
 */
export const useHasChosenSound = () => useSyncExternalStore(subscribe, hasChosenSound, () => false);
