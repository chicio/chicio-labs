"use client";

import { useEffect } from "react";
import { configureRainSoundFiles } from "matrix-design-system";

const rainSoundFiles = {
    room: "/media/audio/rain-sound-room.mp3",
    boom: "/media/audio/rain-sound-boom.mp3",
};

/**
 * Gives the design system the URLs of the Rain Sound's two files, which Fabrizio supplies in
 * `public/media/audio/`. The package fetches them only once the Rain Sound first starts, after the visitor's first
 * gesture, so setting them in an effect is early enough.
 */
export const useRainSoundFilesStore = (): void => {
    useEffect(() => configureRainSoundFiles(rainSoundFiles), []);
};
