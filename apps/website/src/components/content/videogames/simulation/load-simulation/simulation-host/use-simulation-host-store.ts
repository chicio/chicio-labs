"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
    hasChosenSound,
    requestMatrixRainPause,
    useMotionStore,
    useSoundStore,
    useSoundtrack,
    writeSound,
} from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { getAppRootElement } from "@/lib/terminal/terminal-overlay-dom";
import { getOsReducedMotion, subscribeOsReducedMotion } from "@/lib/threshold/os-reduced-motion";
import type { ThresholdSoundAnswer } from "@/lib/threshold/sound-prompt";
import type { SimulationData, SimulationEntry } from "@/types/simulation/simulation";

export interface SimulationHostProps {
    entry: SimulationEntry;
    onClosed: () => void;
}

export type SimulationView = "in" | "open" | "closing" | "out";

interface SimulationHostState {
    view: SimulationView;
    name: string;
    data: SimulationData | null;
    entry: SimulationEntry;
    askSound: boolean;
    soundOn: boolean;
    swirlSoundUrl: string;
}

interface SimulationHostEffects {
    handleSoundAnswer: (answer: ThresholdSoundAnswer) => void;
    handleInComplete: () => void;
    handleOutComplete: () => void;
    handleAbort: () => void;
    handleLeave: (destination?: string) => void;
}

export const simulationName = "Final Fantasy VII";

const dataUrl = "/videogames/simulation.json";
const preludeUrl = "/media/audio/final-fantasy-7-prelude.mp3";
const swirlSoundUrl = "/media/audio/final-fantasy-7-battle-swirl.mp3";
const collapseDuration = 240;

const getServerSnapshot = () => false;

export const useSimulationHostStore = ({
    entry,
    onClosed,
}: SimulationHostProps): ComponentStore<SimulationHostState, SimulationHostEffects> => {
    const router = useRouter();
    const motionEnabled = useMotionStore();
    const osReducedMotion = useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getServerSnapshot);
    const soundLevel = useSoundStore();
    const [askSound] = useState(() => !hasChosenSound());
    const [data, setData] = useState<SimulationData | null>(null);
    const [inDone, setInDone] = useState(false);
    const [phase, setPhase] = useState<SimulationView>("in");
    const [destination, setDestination] = useState<string | undefined>(undefined);
    const pushedEntry = useRef(false);
    const historyConsumed = useRef(false);
    const ignorePopState = useRef(false);

    const view: SimulationView = phase === "in" && inDone && data !== null ? "open" : phase;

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

    const latest = useRef({ view, finish });

    useEffect(() => {
        latest.current = { view, finish };
    });

    const covering = view === "open" || view === "closing";

    useSoundtrack(preludeUrl, covering);

    useEffect(() => {
        if (!covering) {
            return;
        }

        return requestMatrixRainPause();
    }, [covering]);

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

            if (latest.current.view === "in") {
                latest.current.finish();
            } else if (latest.current.view === "open") {
                setPhase("closing");
            }
        };

        window.addEventListener("popstate", handlePopState);

        return () => window.removeEventListener("popstate", handlePopState);
    }, []);

    useEffect(() => {
        let cancelled = false;

        fetch(dataUrl)
            .then((response) => {
                if (!response.ok) {
                    throw new Error(`Simulation data ${response.status}`);
                }

                return response.json() as Promise<SimulationData>;
            })
            .then((json) => {
                if (!cancelled) {
                    setData(json);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    latest.current.finish();
                }
            });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (phase !== "closing") {
            return;
        }

        const delay = motionEnabled && !osReducedMotion ? collapseDuration : 0;
        const timer = setTimeout(() => setPhase("out"), delay);

        return () => clearTimeout(timer);
    }, [phase, motionEnabled, osReducedMotion]);

    const handleSoundAnswer = (answer: ThresholdSoundAnswer) => writeSound(answer);

    const handleInComplete = () => setInDone(true);

    const handleOutComplete = () => finish(destination);

    const handleAbort = () => finish();

    const handleLeave = (target?: string) => {
        setDestination(target);
        setPhase("closing");
    };

    return {
        state: {
            view,
            name: simulationName,
            data,
            entry,
            askSound,
            soundOn: soundLevel !== "off",
            swirlSoundUrl,
        },
        effects: { handleSoundAnswer, handleInComplete, handleOutComplete, handleAbort, handleLeave },
    };
};
