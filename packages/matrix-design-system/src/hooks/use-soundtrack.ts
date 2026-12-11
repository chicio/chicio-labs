"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSoundStore } from "./use-sound-store";

const FADE_STEP_MS = 50;

interface UseSoundtrackOptions {
    volume?: number;
    fadeInMs?: number;
}

export interface Soundtrack {
    /** True while the track is playing. */
    playing: boolean;
    /** True once the browser has refused to start the track without a click. */
    blocked: boolean;
    /** Plays the track, whatever the Sound Preference, or pauses it. Only ever an explicit click should call it. */
    toggle: () => void;
}

/**
 * Plays one looping track on its own while the caller says it is active and the Sound Preference is
 * "effects-and-music", and never at "off". The track fades in, pauses while the tab is hidden, and is stopped and
 * released as soon as that ends or the component unmounts. A track that fails to load, or a browser that refuses to
 * start it, stays silent: nothing is thrown, and `blocked` says when the browser wanted a click.
 *
 * `toggle` is the visitor's explicit control: once clicked it plays the track at any level (an explicit click, so it
 * never writes the Sound Preference) or, if it is playing or still starting, pauses it for good until clicked again.
 * Choosing "off" ends a click's "play": "off" plays nothing, ever, and the next click plays again.
 */
export const useSoundtrack = (src: string, active: boolean, options: UseSoundtrackOptions = {}): Soundtrack => {
    const { volume = 0.5, fadeInMs = 1500 } = options;
    const level = useSoundStore();
    const [choice, setChoice] = useState<"play" | "pause" | null>(null);
    const [playing, setPlaying] = useState(false);
    const [blocked, setBlocked] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [previousLevel, setPreviousLevel] = useState(level);
    const starting = useRef(false);

    if (level !== previousLevel) {
        setPreviousLevel(level);

        if (level === "off" && choice === "play") {
            setChoice(null);
        }
    }

    const shouldPlay = active && (choice === "play" || (choice === null && level === "effects-and-music"));

    const toggle = useCallback(() => {
        if (playing || starting.current) {
            setChoice("pause");

            return;
        }

        setChoice("play");
        setAttempt((previous) => previous + 1);
    }, [playing]);

    useEffect(() => {
        if (!shouldPlay) {
            return;
        }

        const audio = new Audio(src);
        let cancelled = false;
        audio.loop = true;
        audio.volume = 0;

        const step = volume / Math.max(1, Math.round(fadeInMs / FADE_STEP_MS));
        let current = 0;
        let fadeTimer: ReturnType<typeof setInterval> | undefined;

        const stopFade = () => {
            if (fadeTimer !== undefined) {
                clearInterval(fadeTimer);
                fadeTimer = undefined;
            }
        };

        const fadeIn = () => {
            stopFade();
            fadeTimer = setInterval(() => {
                current = Math.min(volume, current + step);
                audio.volume = current;

                if (current >= volume) {
                    stopFade();
                }
            }, FADE_STEP_MS);
        };

        const silence = () => {
            stopFade();
            audio.pause();
            setPlaying(false);
        };

        const start = () => {
            starting.current = true;
            audio
                .play()
                .then(() => {
                    if (cancelled) {
                        return;
                    }

                    starting.current = false;
                    setPlaying(true);
                    setBlocked(false);
                    fadeIn();
                })
                .catch((error: unknown) => {
                    if (cancelled) {
                        return;
                    }

                    starting.current = false;
                    silence();
                    setBlocked(error instanceof Error && error.name === "NotAllowedError");
                });
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                silence();
            } else {
                start();
            }
        };

        audio.addEventListener("error", silence);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        if (!document.hidden) {
            start();
        }

        return () => {
            cancelled = true;
            starting.current = false;
            stopFade();
            audio.removeEventListener("error", silence);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
            setPlaying(false);
        };
    }, [shouldPlay, attempt, src, volume, fadeInMs]);

    return { playing, blocked, toggle };
};
