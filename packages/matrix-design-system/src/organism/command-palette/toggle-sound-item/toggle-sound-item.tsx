"use client";

import { TerminalLine } from "../../../atoms/typography/terminal-blocks";
import { CommandPaletteItem } from "../command-palette-item";
import { MdVolumeOff, MdVolumeUp } from "react-icons/md";
import { FC } from "react";
import { useToggleSoundItemStore } from "./use-toggle-sound-item-store";

export interface ToggleSoundItemProps {
    onTrack?: () => void;
}

export const ToggleSoundItem: FC<ToggleSoundItemProps> = ({ onTrack }) => {
    const { state, effects } = useToggleSoundItemStore(onTrack);
    const { sound } = state;
    const { handleToggleSound } = effects;

    return (
        <CommandPaletteItem value="toggle sound music effects" onSelect={handleToggleSound} closeOnSelect={false}>
            <TerminalLine>
                {sound === "off" ? (
                    <MdVolumeOff className="mr-2 mb-0.5 inline" />
                ) : (
                    <MdVolumeUp className="mr-2 mb-0.5 inline" />
                )}
                {">"} Toggle Sound{" "}
                <span className="text-accent/60 ml-1 font-mono text-xs">[{sound === "off" ? "OFF" : "ON"}]</span>
            </TerminalLine>
        </CommandPaletteItem>
    );
};
