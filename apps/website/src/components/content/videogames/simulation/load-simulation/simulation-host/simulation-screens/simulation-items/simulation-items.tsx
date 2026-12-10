"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";
import { SimulationGameCover } from "../simulation-game-cover";
import { useSimulationItemsStore } from "./use-simulation-items-store";

export interface SimulationItemsProps {
    games: SimulationGame[];
    consoleName?: string;
    onChoose: (value: string | null) => void;
}

export const SimulationItems: FC<SimulationItemsProps> = ({ games, consoleName, onChoose }) => {
    const { state, effects } = useSimulationItemsStore(games, consoleName);
    const { items, highlighted } = state;
    const { handleHighlight, handleFocus } = effects;

    return (
        <div className="simulation-screen simulation-items">
            <Window className="simulation-list-window" onFocus={handleFocus}>
                {items.length === 0 ? (
                    <span>No games here yet.</span>
                ) : (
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
                )}
            </Window>
            <SimulationGameCover game={highlighted} />
        </div>
    );
};
