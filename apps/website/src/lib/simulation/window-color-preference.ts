import { WindowColorName } from "@/types/simulation/simulation";
import { readLocalStorage, writeLocalStorage } from "../local-storage/local-storage";
import { defaultWindowColorName, isWindowColorName } from "./window-color";

const key = "simulation-window-color";

export const windowColorChangeEvent = "simulation-window-color-change";

export const readWindowColor = (): WindowColorName => {
    try {
        const saved = readLocalStorage(key);

        return isWindowColorName(saved) ? saved : defaultWindowColorName;
    } catch {
        return defaultWindowColorName;
    }
};

export const writeWindowColor = (name: WindowColorName) => {
    try {
        writeLocalStorage(key, name);
    } catch {
        return;
    }

    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(windowColorChangeEvent));
    }
};
