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
 * A browser runs the update once it has captured the old page, which takes a rendered frame, normally a few
 * milliseconds. If none has come by then, the update runs anyway: a page that is not painting must not leave the
 * panel waiting on the swap forever.
 */
const updateGraceMs = 1000;

/** The run that set the attribute last: only it may take the attribute off, so an earlier run cannot clear a later one. */
let latestRun: symbol | null = null;

const perform = async ({ direction, animated, soundUrl, update }: ThresholdRun): Promise<void> => {
    if (typeof document.startViewTransition !== "function") {
        update();
        return;
    }

    const root = document.documentElement;
    const run = Symbol(direction);
    let stopSound = () => {};
    let over = false;
    let updated = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;

    const updateOnce = () => {
        clearTimeout(watchdog);

        if (!updated) {
            updated = true;
            update();
        }
    };

    latestRun = run;
    root.setAttribute(thresholdAttribute, animated ? direction : crossfade);

    try {
        const transition = document.startViewTransition(updateOnce);

        watchdog = setTimeout(() => {
            try {
                updateOnce();
            } catch (error) {
                console.error("The Threshold could not swap the page.", error);
            }
        }, updateGraceMs);

        transition.ready.then(
            () => {
                if (animated && direction === "in" && soundUrl && !over) {
                    stopSound = playSwirlSound(soundUrl);
                }
            },
            () => {},
        );
        transition.updateCallbackDone.catch(() => {});

        await transition.finished;
    } finally {
        over = true;
        clearTimeout(watchdog);

        if (latestRun === run) {
            latestRun = null;
            root.removeAttribute(thresholdAttribute);
        }

        stopSound();
    }
};

/**
 * Runs one direction of the Threshold around `update`: the browser's View Transition, scoped to this run by an
 * attribute on `<html>` that is gone again once the last overlapping run has finished, however it ended. A browser
 * without View Transitions swaps at once, with no animation. The promise never rejects: a failing `update` is
 * logged, so a caller that does not await it leaves no unhandled rejection behind.
 */
export const runThreshold = async (run: ThresholdRun): Promise<void> => {
    try {
        await perform(run);
    } catch (error) {
        console.error("The Threshold could not swap the page.", error);
    }
};
