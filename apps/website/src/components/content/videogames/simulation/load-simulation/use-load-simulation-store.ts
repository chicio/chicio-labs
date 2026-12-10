"use client";

import { KeyboardEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { hasChosenSound, useMotionStore, useSoundStore, writeSound } from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { runThreshold } from "@/components/features/simulation/threshold";
import {
    entryTerminalKeyEvent,
    entryTerminalStep,
    initialEntryTerminalState,
    type EntryTerminalEvent,
} from "@/lib/simulation/entry-terminal";
import { getOsReducedMotion, subscribeOsReducedMotion } from "@/lib/threshold/os-reduced-motion";
import type { SimulationEntry } from "@/types/simulation/simulation";
import { loadSimulationAssets, type SimulationAssets } from "./load-simulation-assets";

export interface LoadSimulationProps {
    /** The path of a Game: the Simulation then opens on its Status screen instead of the Main menu. */
    gamePath?: string;
}

interface LoadSimulationState {
    entry: SimulationEntry;
    caption: string;
    captionId: string;
    lines: string[];
    startActive: boolean;
    soundActive: boolean;
    expanded: boolean;
    motionEnabled: boolean;
    assets: SimulationAssets | null;
}

interface LoadSimulationEffects {
    setContainerEl: (el: HTMLDivElement | null) => void;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleYes: () => void;
    handleNo: () => void;
    handleClosed: () => void;
}

const menuCaption = "Browse the collection as a Final Fantasy VII menu";
const gameCaption = "See this Game in a Final Fantasy VII menu";
const swirlSoundUrl = "/media/audio/final-fantasy-7-battle-swirl.mp3";

const getServerSnapshot = () => false;

export const useLoadSimulationStore = ({
    gamePath,
}: LoadSimulationProps): ComponentStore<LoadSimulationState, LoadSimulationEffects> => {
    const motionEnabled = useMotionStore();
    const osReducedMotion = useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getServerSnapshot);
    const soundLevel = useSoundStore();
    const captionId = useId();
    const [terminal, setTerminal] = useState(initialEntryTerminalState);
    const [assets, setAssets] = useState<SimulationAssets | null>(null);
    const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
    const current = useRef(terminal);

    const { stage, lines } = terminal;
    const animated = motionEnabled && !osReducedMotion;
    const soundOn = soundLevel !== "off";

    const focusPrompt = (name: "start" | "sound") =>
        containerEl?.querySelector<HTMLElement>(`[data-prompt="${name}"] button`)?.focus();

    const send = (event: EntryTerminalEvent): boolean => {
        const step = entryTerminalStep(current.current, event);

        if (step.state === current.current) {
            return false;
        }

        current.current = step.state;

        if (step.write) {
            writeSound(step.write);
        }

        setTerminal(step.state);

        return true;
    };

    const sendThenFocusStart = (event: EntryTerminalEvent): boolean => {
        let handled = false;

        flushSync(() => {
            handled = send(event);
        });
        focusPrompt("start");

        return handled;
    };

    const latest = useRef({ animated, soundOn, send, sendThenFocusStart, focusPrompt });

    useEffect(() => {
        latest.current = { animated, soundOn, send, sendThenFocusStart, focusPrompt };
    });

    useEffect(() => {
        if (stage === "sound") {
            latest.current.focusPrompt("sound");
        }
    }, [stage]);

    useEffect(() => {
        if (stage !== "loading") {
            return;
        }

        let cancelled = false;

        loadSimulationAssets().then(
            (loaded) => {
                if (cancelled) {
                    return;
                }

                void runThreshold({
                    direction: "in",
                    animated: latest.current.animated,
                    soundUrl: latest.current.soundOn ? swirlSoundUrl : undefined,
                    update: () =>
                        flushSync(() => {
                            latest.current.send({ type: "loaded" });
                            setAssets(loaded);
                        }),
                });
            },
            () => {
                if (!cancelled) {
                    latest.current.sendThenFocusStart({ type: "failed" });
                }
            },
        );

        return () => {
            cancelled = true;
        };
    }, [stage]);

    const handleYes = () => {
        send({ type: "yes", soundChosen: hasChosenSound() });
    };

    const handleNo = () => {
        send({ type: "no" });
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const keyEvent = entryTerminalKeyEvent(event.key, hasChosenSound());

        if (!keyEvent || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        const handled = keyEvent.type === "escape" ? sendThenFocusStart(keyEvent) : send(keyEvent);

        if (handled) {
            event.preventDefault();
        }
    };

    const handleClosed = () => {
        flushSync(() => {
            setAssets(null);
            send({ type: "closed" });
        });
        focusPrompt("start");
    };

    return {
        state: {
            entry: gamePath ? { kind: "game", gamePath } : { kind: "main" },
            caption: gamePath ? gameCaption : menuCaption,
            captionId,
            lines,
            startActive: stage === "start",
            soundActive: stage === "sound",
            expanded: stage === "loading" || stage === "open",
            motionEnabled,
            assets,
        },
        effects: { setContainerEl, handleKeyDown, handleYes, handleNo, handleClosed },
    };
};
