"use client";

import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";
import { useSimulationMateriaStore } from "./use-simulation-materia-store";

export interface SimulationMateriaProps {
    games: SimulationGame[];
    onChoose: (value: string | null) => void;
}

const orbKinds = ["magic", "support", "command", "independent", "summon"] as const;

export const SimulationMateria: FC<SimulationMateriaProps> = ({ games, onChoose }) => {
    const { state, effects } = useSimulationMateriaStore(games);
    const { items, facts } = state;
    const { handleHighlight } = effects;

    return (
        <div className="simulation-screen simulation-items">
            <Window compact aria-label="Game facts">
                {facts}
            </Window>
            <Window className="simulation-list-window">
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
            </Window>
        </div>
    );
};
