"use client";

import { useEffect } from "react";
import { useSoundStore } from "./use-sound-store";

const FADE_STEP_MS = 50;

interface UseSoundtrackOptions {
    volume?: number;
    fadeInMs?: number;
}

/**
 * Plays one looping track on its own while the caller says it is active and the Sound Preference is on, and never at
 * off. The track fades in, pauses while the tab is hidden, and is stopped and released as soon as that ends or the
 * component unmounts. A track that fails to load, or a browser that refuses to start it, stays silent: nothing is
 * thrown.
 */
export const useSoundtrack = (src: string, active: boolean, options: UseSoundtrackOptions = {}): void => {
    const { volume = 0.5, fadeInMs = 1500 } = options;
    const sound = useSoundStore();
    const shouldPlay = active && sound === "on";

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
        };

        const start = () => {
            audio
                .play()
                .then(() => {
                    if (!cancelled) {
                        fadeIn();
                    }
                })
                .catch(() => {
                    if (!cancelled) {
                        silence();
                    }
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
            stopFade();
            audio.removeEventListener("error", silence);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
        };
    }, [shouldPlay, src, volume, fadeInMs]);
};
