import "./threshold.css";
import { playSwirlSound } from "@/lib/threshold/play-swirl-sound";

export type ThresholdDirection = "in" | "out";

export interface ThresholdRun {
    direction: ThresholdDirection;
    /** False under the Motion Preference or the operating system's reduced motion: a plain crossfade, no spin. */
    animated: boolean;
    /** Plays alongside the spin on the way in, only when animated. Absent means silent. */
    soundUrl?: string;
    /** Swaps the page for the Simulation (or back). Runs exactly once, whatever the browser can do. */
    update: () => void;
}

/** Set on `<html>` for the length of one run; the Threshold's stylesheet matches nothing without it. */
export const thresholdAttribute = "data-threshold";

const crossfade = "crossfade";

/**
 * Runs one direction of the Threshold around `update`: the browser's View Transition, scoped to this run by an
 * attribute on `<html>` that is gone again once the transition has finished, however it ended. A browser without
 * View Transitions swaps at once, with no animation.
 */
export const runThreshold = async ({ direction, animated, soundUrl, update }: ThresholdRun): Promise<void> => {
    if (typeof document.startViewTransition !== "function") {
        update();
        return;
    }

    const root = document.documentElement;
    let stopSound = () => {};
    let over = false;

    root.setAttribute(thresholdAttribute, animated ? direction : crossfade);

    try {
        const transition = document.startViewTransition(update);

        transition.ready.then(
            () => {
                if (animated && direction === "in" && soundUrl && !over) {
                    stopSound = playSwirlSound(soundUrl);
                }
            },
            () => {},
        );

        await transition.finished;
    } finally {
        over = true;
        root.removeAttribute(thresholdAttribute);
        stopSound();
    }
};
