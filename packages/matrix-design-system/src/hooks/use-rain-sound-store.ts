import { useSyncExternalStore } from "react";
import { rainSoundChangeEvent, readRainSound } from "../state/rain-sound/rain-sound";

const subscribe = (callback: () => void) => {
    window.addEventListener(rainSoundChangeEvent, callback);

    return () => {
        window.removeEventListener(rainSoundChangeEvent, callback);
    };
};

/**
 * React hook to subscribe to the Rain Sound switch using useSyncExternalStore. False until the visitor turns it on.
 * SSR: false.
 */
export const useRainSoundStore = () => useSyncExternalStore(subscribe, readRainSound, () => false);
