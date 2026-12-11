"use client";

import { FC } from "react";
import { useRainSoundFilesStore } from "./use-rain-sound-files-store";

/**
 * The design system's Rain Sound assets, bound to this site's files. Rendered once, in the root layout; it draws
 * nothing.
 */
export const RainSoundFiles: FC = () => {
    useRainSoundFilesStore();

    return null;
};
