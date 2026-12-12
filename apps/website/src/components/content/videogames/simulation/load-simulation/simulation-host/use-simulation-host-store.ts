"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
    requestMatrixBackgroundMusicSilence,
    requestMatrixRainPause,
    useMotionStore,
    useSoundtrack,
} from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { runThreshold } from "@/components/features/simulation/threshold";
import { getAppRootElement } from "@/lib/terminal/terminal-overlay-dom";
import { getOsReducedMotion, subscribeOsReducedMotion } from "@/lib/threshold/os-reduced-motion";
import type { SimulationData, SimulationEntry } from "@/types/simulation/simulation";

export interface SimulationHostProps {
    entry: SimulationEntry;
    data: SimulationData;
    /** The Threshold's way in has finished: the Prelude starts only then, so it never overlaps the swirl sound. */
    entered: boolean;
    onClosed: () => void;
}

interface SimulationHostState {
    closing: boolean;
    name: string;
    data: SimulationData;
    entry: SimulationEntry;
}

interface SimulationHostEffects {
    handleLeave: (destination?: string) => void;
}

export const simulationName = "Final Fantasy VII";

const preludeUrl = "/media/audio/final-fantasy-7-prelude.mp3";
/** The Prelude is mastered loud: a fifth of full volume puts it at about the Matrix Background Music's level. */
const preludeOptions = { volume: 0.2 };
const collapseDuration = 240;

const getServerSnapshot = () => false;

/**
 * The Simulation, already open: the entry panel loads its code and data and mounts this inside the Threshold's way
 * in, then tells it when the way in has finished. It owns the history entry, the inert page behind it, the soundtrack,
 * the Matrix Background Music's silence and the rain pause, and runs the Threshold's way out once a screen has asked
 * to leave and the windows have collapsed.
 */
export const useSimulationHostStore = ({
    entry,
    data,
    entered,
    onClosed,
}: SimulationHostProps): ComponentStore<SimulationHostState, SimulationHostEffects> => {
    const router = useRouter();
    const motionEnabled = useMotionStore();
    const osReducedMotion = useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getServerSnapshot);
    const [closing, setClosing] = useState(false);
    const [destination, setDestination] = useState<string | undefined>(undefined);
    const pushedEntry = useRef(false);
    const historyConsumed = useRef(false);
    const ignorePopState = useRef(false);
    const leaving = useRef(false);

    const animated = motionEnabled && !osReducedMotion;

    const finish = (target?: string) => {
        if (target) {
            router.replace(target);
        } else if (!historyConsumed.current) {
            historyConsumed.current = true;
            ignorePopState.current = true;
            window.history.back();
        }

        onClosed();
    };

    const latest = useRef({ finish, animated, destination });

    useEffect(() => {
        latest.current = { finish, animated, destination };
    });

    useSoundtrack(preludeUrl, entered, preludeOptions);

    useEffect(() => requestMatrixRainPause(), []);

    useEffect(() => requestMatrixBackgroundMusicSilence(), []);

    useEffect(() => {
        const appRoot = getAppRootElement();

        appRoot?.setAttribute("inert", "");
        appRoot?.setAttribute("aria-hidden", "true");

        return () => {
            appRoot?.removeAttribute("inert");
            appRoot?.removeAttribute("aria-hidden");
        };
    }, []);

    useEffect(() => {
        if (!pushedEntry.current) {
            pushedEntry.current = true;
            window.history.pushState(null, "", window.location.href);
        }

        const handlePopState = () => {
            if (ignorePopState.current) {
                ignorePopState.current = false;
                return;
            }

            historyConsumed.current = true;
            setClosing(true);
        };

        window.addEventListener("popstate", handlePopState);

        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    useEffect(() => {
        if (!closing) {
            return;
        }

        const timer = setTimeout(
            () => {
                if (leaving.current) {
                    return;
                }

                leaving.current = true;
                void runThreshold({
                    direction: "out",
                    animated: latest.current.animated,
                    update: () => latest.current.finish(latest.current.destination),
                });
            },
            animated ? collapseDuration : 0,
        );

        return () => clearTimeout(timer);
    }, [closing, animated]);

    const handleLeave = (target?: string) => {
        setDestination(target);
        setClosing(true);
    };

    return {
        state: { closing, name: simulationName, data, entry },
        effects: { handleLeave },
    };
};
