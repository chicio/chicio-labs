"use client";

import { useMatrixBackgroundMusic } from "matrix-design-system";

const matrixBackgroundMusicFiles = {
    room: "/media/audio/rain-sound-room.mp3",
    boom: "/media/audio/rain-sound-boom.mp3",
};

/**
 * Gives the design system the URLs of the Matrix Background Music's two files, which Fabrizio supplies in
 * `public/media/audio/`, and keeps its one player alive for as long as the root layout is mounted. The package fetches
 * the files only once the music starts: at the visitor's first gesture on a first landing in a tab, on arrival on a
 * later page load of that tab where the browser lets the audio run.
 */
export const useMatrixBackgroundMusicStore = (): void => {
    useMatrixBackgroundMusic(matrixBackgroundMusicFiles);
};
