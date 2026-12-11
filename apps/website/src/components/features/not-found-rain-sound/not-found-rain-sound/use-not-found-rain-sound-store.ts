"use client";

import { useCallback } from "react";
import { useRainSoundRequest, useSoundStore } from "matrix-design-system";
import { shouldShowRainSoundControl } from "@/lib/sound/rain-sound-control";
import { trackWith } from "@/lib/tracking/tracking";
import { tracking } from "@/types/configuration/tracking";
import type { ComponentStore } from "matrix-component-store";

interface NotFoundRainSoundState {
    visible: boolean;
    playing: boolean;
}

interface NotFoundRainSoundEffects {
    handleToggle: () => void;
}

/**
 * The 404 asks the design system for the Rain Sound for as long as it is mounted: no switch, no file, nothing stored.
 * An open Easter Egg already silences it, as everywhere, and with no rain falling (reduced motion) there is neither
 * sound nor control.
 */
export const useNotFoundRainSoundStore = (): ComponentStore<NotFoundRainSoundState, NotFoundRainSoundEffects> => {
    const level = useSoundStore();
    const { playing, blocked, falling, pressed, toggle } = useRainSoundRequest();

    const handleToggle = useCallback(() => {
        trackWith({
            category: tracking.category.notfound,
            label: tracking.label.body,
            action: tracking.action.notfound_toggle_rain_sound,
        });
        toggle();
    }, [toggle]);

    return {
        state: { visible: shouldShowRainSoundControl({ falling, level, playing, blocked, pressed }), playing },
        effects: { handleToggle },
    };
};
