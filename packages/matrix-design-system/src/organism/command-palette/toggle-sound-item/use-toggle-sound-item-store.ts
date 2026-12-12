"use client";

import { useSoundStore } from "../../../hooks/use-sound-store";
import { nextSoundLevel, writeSound } from "../../../state/sound/sound";
import type { SoundLevel } from "../../../state/sound/sound";
import type { ComponentStore } from "matrix-component-store";
import { useCallback } from "react";

interface ToggleSoundItemState {
    level: SoundLevel;
}

interface ToggleSoundItemEffects {
    handleToggleSound: () => void;
}

export const useToggleSoundItemStore = (
    onTrack?: () => void,
): ComponentStore<ToggleSoundItemState, ToggleSoundItemEffects> => {
    const level = useSoundStore();

    const handleToggleSound = useCallback(() => {
        onTrack?.();
        writeSound(nextSoundLevel(level));
    }, [onTrack, level]);

    return {
        state: { level },
        effects: { handleToggleSound },
    };
};
