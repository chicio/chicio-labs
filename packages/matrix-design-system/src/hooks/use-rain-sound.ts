"use client";

import { useEffect } from "react";
import { rainColumns } from "../sound/rain-notes";
import { acquireRainSoundPlayer } from "../sound/rain-sound-player";
import { reportRainFalling } from "../state/rain-sound/rain-sound-falling";

interface UseRainSoundOptions {
    /** True while this rain is actually being drawn and moving: not paused, with a renderer showing. */
    falling: boolean;
    /** Steps per second of the renderer showing. */
    stepRate: number;
    density: number;
    /** Glyph size in pixels. */
    fontSize: number;
    /** The element the rain fills; the viewport's width stands in until it is known. */
    element: HTMLElement | null;
}

/**
 * Lets one `MatrixRain` take part in the page's single Rain Sound: it reports its speed, Density and Columns while it
 * falls. The sound itself (switch, Sound Preference, tab visibility, silence requests) is decided in one place; this
 * only says what the rain looks like.
 */
export const useRainSound = ({ falling, stepRate, density, fontSize, element }: UseRainSoundOptions): void => {
    useEffect(() => acquireRainSoundPlayer(), []);

    useEffect(() => {
        if (!falling) {
            return;
        }

        return reportRainFalling(() => ({
            stepRate,
            density,
            columns: rainColumns(element?.clientWidth || window.innerWidth, fontSize),
        }));
    }, [falling, stepRate, density, fontSize, element]);
};
