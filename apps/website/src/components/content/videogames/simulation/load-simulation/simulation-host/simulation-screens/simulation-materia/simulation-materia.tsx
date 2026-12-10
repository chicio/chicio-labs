"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";
import { SimulationGameCover } from "../simulation-game-cover";
import { useSimulationMateriaStore } from "./use-simulation-materia-store";

export interface SimulationMateriaProps {
    games: SimulationGame[];
    onChoose: (value: string | null) => void;
}

const orbKinds = ["magic", "support", "command", "independent", "summon"] as const;

export const SimulationMateria: FC<SimulationMateriaProps> = ({ games, onChoose }) => {
    const { state, effects } = useSimulationMateriaStore(games);
    const { items, highlighted } = state;
    const { handleHighlight, handleFocus } = effects;

    return (
        <div className="simulation-screen simulation-items">
            <Window className="simulation-list-window" onFocus={handleFocus}>
                {items.length === 0 ? (
                    <span>No Final Fantasy games here yet.</span>
                ) : (
                    <Command aria-label="Materia" columns={2} onValueChange={onChoose} onHighlight={handleHighlight}>
                        {items.map((game, index) => (
                            <CommandItem
                                key={game.path}
                                value={game.path}
                                icon={
                                    <span
                                        aria-hidden="true"
                                        className={`mako-materia-orb mako-materia-orb--${orbKinds[index % orbKinds.length]}`}
                                    />
                                }
                            >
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
