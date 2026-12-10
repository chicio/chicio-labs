"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";
import { useSimulationItemsStore } from "./use-simulation-items-store";

export interface SimulationItemsProps {
    games: SimulationGame[];
    consoleName?: string;
    onChoose: (value: string | null) => void;
}

export const SimulationItems: FC<SimulationItemsProps> = ({ games, consoleName, onChoose }) => {
    const { state, effects } = useSimulationItemsStore(games, consoleName);
    const { items, description } = state;
    const { handleHighlight } = effects;

    return (
        <div className="simulation-screen simulation-items">
            <Window compact aria-label="Description">
                {description}
            </Window>
            <Window className="simulation-list-window">
                <Command
                    aria-label={consoleName ? `${consoleName} items` : "Items"}
                    columns={2}
                    onValueChange={onChoose}
                    onHighlight={handleHighlight}
                >
                    {items.map((game) => (
                        <CommandItem key={game.path} value={game.path} quantity={game.releaseYear}>
                            {game.title}
                        </CommandItem>
                    ))}
                </Command>
            </Window>
        </div>
    );
};
