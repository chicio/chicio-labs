"use client";

import { useEffect } from "react";
import { acquireMatrixBackgroundMusicPlayer } from "../sound/matrix-background-music-player";
import type { MatrixBackgroundMusicFiles } from "../sound/matrix-background-music-player";

/**
 * Plays the Matrix Background Music on every page of the host: the host calls this once, from its root, with the URLs
 * of the two audio files it serves (the package ships none; both are optional, and the music plays on without the one
 * that is missing). The music carries on from page to page, so a client-side navigation never restarts it, and it
 * depends on nothing on screen: no `MatrixRain` is needed.
 *
 * It plays only while the Sound Preference is on, the tab is visible and nothing has asked for silence, and not before
 * the visitor's first click or keypress. Its opening boom plays once per browser tab.
 */
export const useMatrixBackgroundMusic = (files: MatrixBackgroundMusicFiles = {}): void => {
    const { room, boom } = files;

    useEffect(() => acquireMatrixBackgroundMusicPlayer({ room, boom }), [room, boom]);
};
