"use client";

import { FC } from "react";
import { Button } from "matrix-design-system";
import { MdMusicNote, MdMusicOff } from "react-icons/md";
import { useNotFoundRainSoundStore } from "./use-not-found-rain-sound-store";

export const NotFoundRainSound: FC = () => {
    const { state, effects } = useNotFoundRainSoundStore();

    if (!state.visible) {
        return null;
    }

    return (
        <Button type="button" onClick={effects.handleToggle} className="mt-3 justify-center">
            {state.playing ? <MdMusicOff aria-hidden size={18} /> : <MdMusicNote aria-hidden size={18} />}
            {state.playing ? "Pause rain sound" : "Play rain sound"}
        </Button>
    );
};
