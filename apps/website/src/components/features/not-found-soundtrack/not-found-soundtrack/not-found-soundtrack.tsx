"use client";

import { FC } from "react";
import { Button } from "matrix-design-system";
import { MdMusicNote, MdMusicOff } from "react-icons/md";
import { useNotFoundSoundtrackStore } from "./use-not-found-soundtrack-store";

export const NotFoundSoundtrack: FC = () => {
    const { state, effects } = useNotFoundSoundtrackStore();

    if (!state.visible) {
        return null;
    }

    return (
        <Button type="button" onClick={effects.handleToggle} className="mt-3 justify-center">
            {state.playing ? <MdMusicOff aria-hidden size={18} /> : <MdMusicNote aria-hidden size={18} />}
            {state.playing ? "Pause music" : "Play music"}
        </Button>
    );
};
