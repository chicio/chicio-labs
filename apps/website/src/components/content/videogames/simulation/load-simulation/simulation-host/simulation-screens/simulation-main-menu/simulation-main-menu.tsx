"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { ConsoleCardFacts } from "@/types/simulation/simulation";
import { SimulationConsoleCard } from "./simulation-console-card";

export interface SimulationMainMenuProps {
    cards: ConsoleCardFacts[];
    pulse: boolean;
    onConsoleChoose: (value: string | null) => void;
}

/** The Main menu's own content: the party window of Console cards. Its commands are the menu beside every screen. */
export const SimulationMainMenu: FC<SimulationMainMenuProps> = ({ cards, pulse, onConsoleChoose }) => (
    <Window className="simulation-list-window simulation-party" aria-label="Party">
        <Command aria-label="Consoles" columns={2} onValueChange={onConsoleChoose}>
            {cards.map((card) => (
                <CommandItem key={card.path} value={card.name}>
                    <SimulationConsoleCard card={card} pulse={pulse} />
                </CommandItem>
            ))}
        </Command>
    </Window>
);
