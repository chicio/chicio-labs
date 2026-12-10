"use client";

import { FC } from "react";
import { Command, CommandItem, Counter, Window } from "@bruceblay/materia-ui";
import type { CollectionStats } from "@/lib/content/videogames/collection-stats";
import type { SimulationCommand, SimulationSection } from "@/types/simulation/simulation";
import { useSimulationMenuStore } from "./use-simulation-menu-store";

export interface SimulationMenuProps {
    section: SimulationSection;
    stats: CollectionStats;
    onCommand: (command: SimulationCommand) => void;
    onEnterContent: () => void;
}

/**
 * The commands of the Simulation, on every screen: the window of the five commands with the current section marked as
 * selected, and the Counter under it. Below 768 px the stylesheet turns the commands into a row at the bottom.
 */
export const SimulationMenu: FC<SimulationMenuProps> = ({ section, stats, onCommand, onEnterContent }) => {
    const { state, effects } = useSimulationMenuStore({ section, stats, onCommand, onEnterContent });
    const { counterItems } = state;
    const { handleValueChange, handleClickCapture, handleClick, handleKeyDownCapture } = effects;

    return (
        <>
            <Window className="simulation-list-window simulation-menu">
                <div onClickCapture={handleClickCapture} onClick={handleClick} onKeyDownCapture={handleKeyDownCapture}>
                    <Command aria-label="Main menu" value={section} onValueChange={handleValueChange}>
                        <CommandItem value="consoles">Consoles</CommandItem>
                        <CommandItem value="items">Items</CommandItem>
                        <CommandItem value="materia">Materia</CommandItem>
                        <CommandItem value="config">Config</CommandItem>
                        <CommandItem value="quit">Quit</CommandItem>
                    </Command>
                </div>
            </Window>
            <Counter className="simulation-counter" aria-label="Collection" items={counterItems} />
        </>
    );
};
