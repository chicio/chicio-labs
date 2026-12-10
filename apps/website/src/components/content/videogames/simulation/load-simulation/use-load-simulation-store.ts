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
    shouldStartOnEnter,
    type EntryEnterContext,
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
    line: string | null;
    idle: boolean;
    soundActive: boolean;
    motionEnabled: boolean;
    commandId: string;
    hintId: string;
    /** The Threshold's way in has finished: the Simulation, already mounted inside it, can start its Prelude. */
    entered: boolean;
    assets: SimulationAssets | null;
}

interface LoadSimulationEffects {
    setContainerEl: (el: HTMLDivElement | null) => void;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleStart: () => void;
    handleSoundYes: () => void;
    handleSoundNo: () => void;
    handleClosed: () => void;
}

const swirlSoundUrl = "/media/audio/final-fantasy-7-battle-swirl.mp3";

const getServerSnapshot = () => false;

export const useLoadSimulationStore = ({
    gamePath,
}: LoadSimulationProps): ComponentStore<LoadSimulationState, LoadSimulationEffects> => {
    const motionEnabled = useMotionStore();
    const osReducedMotion = useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getServerSnapshot);
    const soundLevel = useSoundStore();
    const commandId = useId();
    const hintId = useId();
    const [terminal, setTerminal] = useState(initialEntryTerminalState);
    const [assets, setAssets] = useState<SimulationAssets | null>(null);
    const [entered, setEntered] = useState(false);
    const [inView, setInView] = useState(false);
    const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);
    const current = useRef(terminal);
    const wayIn = useRef(0);

    const { stage, line } = terminal;
    const idle = stage === "idle";
    const animated = motionEnabled && !osReducedMotion;
    const soundOn = soundLevel !== "off";

    const focusPrompt = (name: "start" | "sound") =>
        containerEl?.querySelector<HTMLElement>(`[data-prompt="${name}"]${name === "sound" ? " button" : ""}`)?.focus();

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

    const start = () => send({ type: "start", soundChosen: hasChosenSound() });

    const focusContext = (): EntryEnterContext["focus"] => {
        const active = document.activeElement;

        if (!active || active === document.body || active === document.documentElement) {
            return "page";
        }

        return containerEl?.contains(active) ? "panel" : "elsewhere";
    };

    const latest = useRef({ animated, soundOn, send, sendThenFocusStart, focusPrompt, start, focusContext });

    useEffect(() => {
        latest.current = { animated, soundOn, send, sendThenFocusStart, focusPrompt, start, focusContext };
    });

    useEffect(() => {
        if (!containerEl) {
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            setInView(entries.some((entry) => entry.isIntersecting));
        });

        observer.observe(containerEl);

        return () => observer.disconnect();
    }, [containerEl]);

    useEffect(() => {
        if (!idle || !inView) {
            return;
        }

        const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
            if (shouldStartOnEnter(event, { focus: latest.current.focusContext(), idle: true, inView: true })) {
                event.preventDefault();
                latest.current.start();
            }
        };

        document.addEventListener("keydown", handleDocumentKeyDown);

        return () => document.removeEventListener("keydown", handleDocumentKeyDown);
    }, [idle, inView]);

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

                const run = ++wayIn.current;

                void runThreshold({
                    direction: "in",
                    animated: latest.current.animated,
                    soundUrl: latest.current.soundOn ? swirlSoundUrl : undefined,
                    update: () =>
                        flushSync(() => {
                            latest.current.send({ type: "loaded" });
                            setAssets(loaded);
                        }),
                }).then(() => {
                    if (wayIn.current === run) {
                        setEntered(true);
                    }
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

    const handleStart = () => {
        start();
    };

    const handleSoundYes = () => {
        send({ type: "answer", answer: "effects-and-music" });
    };

    const handleSoundNo = () => {
        send({ type: "answer", answer: "off" });
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const keyEvent = entryTerminalKeyEvent(event.key);

        if (!keyEvent || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        const handled = keyEvent.type === "escape" ? sendThenFocusStart(keyEvent) : send(keyEvent);

        if (handled) {
            event.preventDefault();
        }
    };

    const handleClosed = () => {
        wayIn.current += 1;
        flushSync(() => {
            setAssets(null);
            setEntered(false);
            send({ type: "closed" });
        });
        focusPrompt("start");
    };

    return {
        state: {
            entry: gamePath ? { kind: "game", gamePath } : { kind: "main" },
            line,
            idle,
            soundActive: stage === "sound",
            motionEnabled,
            commandId,
            hintId,
            entered,
            assets,
        },
        effects: { setContainerEl, handleKeyDown, handleStart, handleSoundYes, handleSoundNo, handleClosed },
    };
};
