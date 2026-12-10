"use client";

import { KeyboardEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMotionStore } from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import { getOsReducedMotion, subscribeOsReducedMotion } from "@/lib/threshold/os-reduced-motion";
import { playSwirlSound } from "@/lib/threshold/play-swirl-sound";
import { loadCommand, soundPromptKey, type ThresholdSoundAnswer } from "@/lib/threshold/sound-prompt";
import { createSwirlRenderer } from "@/lib/threshold/swirl-renderer";
import {
    crossfadeDuration,
    sampleThreshold,
    type ThresholdDirection,
    type ThresholdPhase,
} from "@/lib/threshold/timeline";

export interface ThresholdProps {
    direction: ThresholdDirection;
    /** The Simulation's display name, which the prompt turns into the command that loads it. */
    name: string;
    /** Whether to ask about sound before going in: true only while the visitor has never chosen. */
    askSound: boolean;
    soundOn: boolean;
    swirlSoundUrl: string;
    onSoundAnswer: (answer: ThresholdSoundAnswer) => void;
    onComplete: () => void;
    onAbort: () => void;
}

export type ThresholdMode = "swirl" | "crossfade";

interface ThresholdState {
    prompting: boolean;
    mode: ThresholdMode;
    command: string;
    /**
     * True from the first swirl frame to the last: the rain is frozen, its canvas stops drawing, and the
     * swirl canvas twists that frame over it. In the rain phase the live rain shows instead.
     */
    frozen: boolean;
    stageStyle: { opacity: number; transition?: string };
    announcement: string;
}

interface ThresholdEffects {
    setRainCanvas: (el: HTMLCanvasElement | null) => void;
    setSwirlCanvas: (el: HTMLCanvasElement | null) => void;
    setDialogEl: (el: HTMLDivElement | null) => void;
    handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    handleAnswer: (answer: ThresholdSoundAnswer) => () => void;
}

const getServerSnapshot = () => false;

export const useThresholdStore = ({
    direction,
    name,
    askSound,
    soundOn,
    swirlSoundUrl,
    onSoundAnswer,
    onComplete,
    onAbort,
}: ThresholdProps): ComponentStore<ThresholdState, ThresholdEffects> => {
    const motionEnabled = useMotionStore();
    const osReducedMotion = useSyncExternalStore(subscribeOsReducedMotion, getOsReducedMotion, getServerSnapshot);
    const [prompting, setPrompting] = useState(askSound && direction === "in");
    const [webGl2Failed, setWebGl2Failed] = useState(false);
    const [rainCanvas, setRainCanvas] = useState<HTMLCanvasElement | null>(null);
    const [swirlCanvas, setSwirlCanvas] = useState<HTMLCanvasElement | null>(null);
    const [dialogEl, setDialogEl] = useState<HTMLDivElement | null>(null);
    const [opacity, setOpacity] = useState(direction === "in" ? 0 : 1);
    const [phase, setPhase] = useState<ThresholdPhase>(direction === "in" ? "rain" : "flash");
    const [announcement, setAnnouncement] = useState("");
    const latest = useRef({ soundOn, onSoundAnswer, onComplete, onAbort });
    const stopSound = useRef<() => void>(() => {});

    useEffect(() => {
        latest.current = { soundOn, onSoundAnswer, onComplete, onAbort };
    }, [soundOn, onSoundAnswer, onComplete, onAbort]);

    const animated = motionEnabled && !osReducedMotion;
    const mode: ThresholdMode = animated && !webGl2Failed ? "swirl" : "crossfade";
    const playing = !prompting;

    useEffect(() => {
        dialogEl?.focus();
    }, [dialogEl]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setAnnouncement(direction === "in" ? `Loading ${name}` : `Leaving ${name}`);
        }, 50);

        return () => clearTimeout(timer);
    }, [direction, name]);

    useEffect(() => {
        if (!rainCanvas || !swirlCanvas) {
            return;
        }

        let renderer: ReturnType<typeof createSwirlRenderer> = null;
        let frameId = 0;
        let startedAt: number | null = null;
        let shownPhase: ThresholdPhase | null = null;
        let shownOpacity: number | null = null;

        const frame = (now: number) => {
            renderer ??= createSwirlRenderer(swirlCanvas, rainCanvas);

            if (!renderer) {
                setWebGl2Failed(true);
                return;
            }

            startedAt ??= now;

            const sample = sampleThreshold(direction, now - startedAt);

            if (sample.phase !== "rain") {
                renderer.render({ strength: sample.swirl, cover: sample.cover });
            }

            if (sample.phase !== shownPhase) {
                shownPhase = sample.phase;
                setPhase(sample.phase);
            }

            if (sample.opacity !== shownOpacity) {
                shownOpacity = sample.opacity;
                setOpacity(sample.opacity);
            }

            if (sample.done) {
                latest.current.onComplete();
                return;
            }

            frameId = requestAnimationFrame(frame);
        };

        frameId = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(frameId);
            renderer?.dispose();
        };
    }, [direction, rainCanvas, swirlCanvas]);

    useEffect(() => {
        if (!playing || mode !== "crossfade") {
            return;
        }

        const frameId = requestAnimationFrame(() => setOpacity(direction === "in" ? 1 : 0));
        const timer = setTimeout(() => latest.current.onComplete(), crossfadeDuration);

        return () => {
            cancelAnimationFrame(frameId);
            clearTimeout(timer);
        };
    }, [playing, mode, direction]);

    useEffect(() => {
        if (direction === "in" && mode === "swirl" && phase === "swirl" && latest.current.soundOn) {
            stopSound.current = playSwirlSound(swirlSoundUrl);
        }
    }, [direction, mode, phase, swirlSoundUrl]);

    useEffect(() => () => stopSound.current(), []);

    const handleAnswer = useCallback(
        (answer: ThresholdSoundAnswer) => () => {
            setPrompting(false);
            latest.current.onSoundAnswer(answer);
        },
        [],
    );

    const handleKeyDown = useCallback(
        (event: KeyboardEvent<HTMLDivElement>) => {
            const result = soundPromptKey(event.key);

            if (!result || (event.key === "Enter" && event.target instanceof HTMLButtonElement)) {
                return;
            }

            event.preventDefault();

            if ("abort" in result) {
                latest.current.onAbort();
                return;
            }

            handleAnswer(result.answer)();
        },
        [handleAnswer],
    );

    return {
        state: {
            prompting,
            mode,
            command: loadCommand(name),
            frozen: phase !== "rain",
            stageStyle: {
                opacity,
                transition: mode === "crossfade" ? `opacity ${crossfadeDuration}ms linear` : undefined,
            },
            announcement,
        },
        effects: { setRainCanvas, setSwirlCanvas, setDialogEl, handleKeyDown, handleAnswer },
    };
};
