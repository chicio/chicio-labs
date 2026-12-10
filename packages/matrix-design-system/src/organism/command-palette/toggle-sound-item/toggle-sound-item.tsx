"use client";

import { TerminalLine } from "../../../atoms/typography/terminal-blocks";
import { CommandPaletteItem } from "../command-palette-item";
import { MdMusicNote, MdVolumeOff, MdVolumeUp } from "react-icons/md";
import { FC } from "react";
import { useToggleSoundItemStore } from "./use-toggle-sound-item-store";

export interface ToggleSoundItemProps {
    onTrack?: () => void;
}

const LABELS = { off: "OFF", effects: "EFFECTS", "effects-and-music": "MUSIC" } as const;

export const ToggleSoundItem: FC<ToggleSoundItemProps> = ({ onTrack }) => {
    const { state, effects } = useToggleSoundItemStore(onTrack);
    const { level } = state;
    const { handleToggleSound } = effects;

    return (
        <CommandPaletteItem value="toggle sound music effects" onSelect={handleToggleSound} closeOnSelect={false}>
            <TerminalLine>
                {level === "off" && <MdVolumeOff className="mr-2 mb-0.5 inline" />}
                {level === "effects" && <MdVolumeUp className="mr-2 mb-0.5 inline" />}
                {level === "effects-and-music" && <MdMusicNote className="mr-2 mb-0.5 inline" />}
                {">"} Toggle Sound <span className="text-accent/60 ml-1 font-mono text-xs">[{LABELS[level]}]</span>
            </TerminalLine>
        </CommandPaletteItem>
    );
};
