"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";
import { SimulationGameCover } from "../simulation-game-cover";
import { useSimulationGamesStore } from "./use-simulation-games-store";

export interface SimulationGamesProps {
    games: SimulationGame[];
    consoleName?: string;
    onChoose: (value: string | null) => void;
}

export const SimulationGames: FC<SimulationGamesProps> = ({ games, consoleName, onChoose }) => {
    const { state, effects } = useSimulationGamesStore(games, consoleName);
    const { listedGames, highlighted } = state;
    const { handleFocus } = effects;

    return (
        <div className="simulation-screen simulation-games">
            <Window className="simulation-list-window" onFocus={handleFocus}>
                {listedGames.length === 0 ? (
                    <span>No games here yet.</span>
                ) : (
                    <Command aria-label={consoleName ? `${consoleName} games` : "Games"} onValueChange={onChoose}>
                        {listedGames.map((game) => (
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
