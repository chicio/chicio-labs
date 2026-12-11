"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { useSoundStore, useSoundtrack } from "matrix-design-system";
import { getEasterEggOverlaySlug, subscribeToEasterEggOverlay } from "@/lib/easter-eggs/easter-egg-overlay-state";
import { getOnlineStatus, getServerOnlineStatus, subscribeToOnlineStatus } from "@/lib/sound/online-status";
import { shouldShowSoundtrackControl } from "@/lib/sound/soundtrack-control";
import { trackWith } from "@/lib/tracking/tracking";
import { tracking } from "@/types/configuration/tracking";
import type { ComponentStore } from "matrix-component-store";

export const NOT_FOUND_TRACK_SRC = "/media/audio/the-matrix-404.mp3";

interface NotFoundSoundtrackState {
    visible: boolean;
    playing: boolean;
}

interface NotFoundSoundtrackEffects {
    handleToggle: () => void;
}

const getServerEasterEggOpen = (): boolean => false;

const getEasterEggOpen = (): boolean => getEasterEggOverlaySlug() !== null;

/**
 * The track gives way while an Easter Egg is open, because the film clip is then the only sound. It is the
 * soundtrack's `active` flag, not a pause, so the visitor's last choice (autoplay, a pressed Play, a Pause) is
 * what applies again when the egg closes.
 */
export const useNotFoundSoundtrackStore = (): ComponentStore<NotFoundSoundtrackState, NotFoundSoundtrackEffects> => {
    const online = useSyncExternalStore(subscribeToOnlineStatus, getOnlineStatus, getServerOnlineStatus);
    const easterEggOpen = useSyncExternalStore(subscribeToEasterEggOverlay, getEasterEggOpen, getServerEasterEggOpen);
    const level = useSoundStore();
    const { playing, blocked, toggle } = useSoundtrack(NOT_FOUND_TRACK_SRC, online && !easterEggOpen);
    const [pressed, setPressed] = useState(false);

    const handleToggle = useCallback(() => {
        trackWith({
            category: tracking.category.notfound,
            label: tracking.label.body,
            action: tracking.action.notfound_toggle_music,
        });
        setPressed(true);
        toggle();
    }, [toggle]);

    return {
        state: { visible: shouldShowSoundtrackControl({ online, level, playing, blocked, pressed }), playing },
        effects: { handleToggle },
    };
};
