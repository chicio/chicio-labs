"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isAudioRunning, subscribeAudioRunning } from "../sound/audio-engine";
import { shouldPlayRainSound } from "../sound/rain-sound-gate";
import { isRainFalling, subscribeRainFalling } from "../state/rain-sound/rain-sound-falling";
import { requestRainSound } from "../state/rain-sound/rain-sound-request";
import type { RainSoundRequest, RainSoundRequestMode } from "../state/rain-sound/rain-sound-request";
import { isRainSoundSilenced, subscribeRainSoundSilence } from "../state/rain-sound/rain-sound-silence";
import { useRainSoundStore } from "./use-rain-sound-store";
import { useSoundStore } from "./use-sound-store";

type Choice = "play" | "pause" | null;

export interface RainSoundRequestControl {
    /** True while the Rain Sound is actually sounding. */
    playing: boolean;
    /** True while the browser has not let audio start yet (no click or key press so far). */
    blocked: boolean;
    /** True while some rain is falling: with none there is no Rain Sound to offer. */
    falling: boolean;
    /** True once the visitor has pressed Play or Pause, and has not since chosen "off". */
    pressed: boolean;
    /** Plays the Rain Sound at any level, or pauses it for this page view. Only an explicit click should call it. */
    toggle: () => void;
}

const MODES: Record<NonNullable<Choice> | "none", RainSoundRequestMode> = {
    play: "any-level",
    pause: "paused",
    none: "auto",
};

/**
 * Asks for the Rain Sound on this page, without its switch, for as long as the caller is mounted (a page whose mood it
 * is, like the 404). It starts on its own only at effects and music, like everything continuous. `toggle` is the
 * visitor's explicit control: Play plays it at any level, and never writes the Sound Preference or the switch; Pause
 * silences it for this page view. Choosing "off" ends an explicit Play, and the next click plays again.
 */
export const useRainSoundRequest = (): RainSoundRequestControl => {
    const level = useSoundStore();
    const switchedOn = useRainSoundStore();
    const falling = useSyncExternalStore(subscribeRainFalling, isRainFalling, () => false);
    const silenced = useSyncExternalStore(subscribeRainSoundSilence, isRainSoundSilenced, () => false);
    const running = useSyncExternalStore(subscribeAudioRunning, isAudioRunning, () => false);
    const [choice, setChoice] = useState<Choice>(null);
    const [previousLevel, setPreviousLevel] = useState(level);
    const request = useRef<RainSoundRequest | null>(null);

    if (level !== previousLevel) {
        setPreviousLevel(level);

        if (level === "off" && choice === "play") {
            setChoice(null);
        }
    }

    const mode = MODES[choice ?? "none"];

    useEffect(() => {
        const held = requestRainSound();
        request.current = held;

        return () => {
            held.release();
            request.current = null;
        };
    }, []);

    useEffect(() => {
        request.current?.setMode(mode);
    }, [mode]);

    const playing =
        running &&
        shouldPlayRainSound({
            switchedOn,
            paused: mode === "paused",
            requested: mode !== "paused",
            requestedAtAnyLevel: mode === "any-level",
            level,
            hidden: false,
            falling,
            silenced,
        });

    const toggle = useCallback(() => {
        setChoice(playing ? "pause" : "play");
    }, [playing]);

    return { playing, blocked: !running, falling, pressed: choice !== null, toggle };
};
