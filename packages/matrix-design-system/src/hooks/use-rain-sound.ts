"use client";

import { useEffect, useRef } from "react";
import { rainColumns } from "../sound/rain-intensity";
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
 *
 * The registration lives exactly as long as the rain falls. The settings are read live, as the Columns are, so a
 * preset click or a slider drag changes the Rain Sound without releasing and registering again (which would stop it).
 */
export const useRainSound = ({ falling, stepRate, density, fontSize, element }: UseRainSoundOptions): void => {
    const settings = useRef({ stepRate, density, fontSize, element });

    useEffect(() => acquireRainSoundPlayer(), []);

    useEffect(() => {
        settings.current = { stepRate, density, fontSize, element };
    }, [stepRate, density, fontSize, element]);

    useEffect(() => {
        if (!falling) {
            return;
        }

        return reportRainFalling(() => ({
            stepRate: settings.current.stepRate,
            density: settings.current.density,
            columns: rainColumns(settings.current.element?.clientWidth || window.innerWidth, settings.current.fontSize),
        }));
    }, [falling]);
};
