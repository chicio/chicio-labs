"use client";

import { FC } from "react";
import { Command, CommandItem, Counter, Window } from "@bruceblay/materia-ui";
import type { CollectionStats } from "@/lib/content/videogames/collection-stats";
import type { ConsoleCardFacts } from "@/types/simulation/simulation";
import { SimulationConsoleCard } from "./simulation-console-card";
import { useSimulationMainMenuStore } from "./use-simulation-main-menu-store";

export interface SimulationMainMenuProps {
    cards: ConsoleCardFacts[];
    stats: CollectionStats;
    onCommand: (value: string | null) => void;
    onConsoleChoose: (value: string | null) => void;
}

export const SimulationMainMenu: FC<SimulationMainMenuProps> = ({ cards, stats, onCommand, onConsoleChoose }) => {
    const { state, effects } = useSimulationMainMenuStore({ stats, onCommand });
    const { counterItems } = state;
    const { setPartyEl, setCommandEl, handleCommand, handlePartyKeyDown } = effects;

    return (
        <div className="simulation-main">
            <div className="simulation-main-side">
                <Window className="simulation-list-window simulation-commands">
                    <div ref={setCommandEl}>
                        <Command aria-label="Main menu" value={null} onValueChange={handleCommand}>
                            <CommandItem value="consoles">Consoles</CommandItem>
                            <CommandItem value="items">Items</CommandItem>
                            <CommandItem value="materia">Materia</CommandItem>
                            <CommandItem value="config">Config</CommandItem>
                            <CommandItem value="quit">Quit</CommandItem>
                        </Command>
                    </div>
                </Window>
                <Counter aria-label="Collection" items={counterItems} />
            </div>
            <Window className="simulation-list-window simulation-party" aria-label="Party">
                <div ref={setPartyEl} onKeyDown={handlePartyKeyDown}>
                    <Command aria-label="Consoles" columns={2} onValueChange={onConsoleChoose}>
                        {cards.map((card) => (
                            <CommandItem key={card.path} value={card.name}>
                                <SimulationConsoleCard card={card} />
                            </CommandItem>
                        ))}
                    </Command>
                </div>
            </Window>
        </div>
    );
};
