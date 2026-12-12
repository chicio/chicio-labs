"use client";

import { useSoundStore } from "../../../hooks/use-sound-store";
import { oppositeSound, writeSound } from "../../../state/sound/sound";
import type { SoundPreference } from "../../../state/sound/sound";
import type { ComponentStore } from "matrix-component-store";
import { useCallback } from "react";

interface ToggleSoundItemState {
    sound: SoundPreference;
}

interface ToggleSoundItemEffects {
    handleToggleSound: () => void;
}

export const useToggleSoundItemStore = (
    onTrack?: () => void,
): ComponentStore<ToggleSoundItemState, ToggleSoundItemEffects> => {
    const sound = useSoundStore();

    const handleToggleSound = useCallback(() => {
        onTrack?.();
        writeSound(oppositeSound(sound));
    }, [onTrack, sound]);

    return {
        state: { sound },
        effects: { handleToggleSound },
    };
};
