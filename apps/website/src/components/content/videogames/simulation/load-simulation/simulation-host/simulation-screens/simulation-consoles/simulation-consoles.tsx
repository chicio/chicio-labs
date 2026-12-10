"use client";

import { FC } from "react";
import { CharacterCard, Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { PartyMember } from "@/types/simulation/simulation";
import { useSimulationConsolesStore } from "./use-simulation-consoles-store";

export interface SimulationConsolesProps {
    party: PartyMember[];
    onChoose: (value: string | null) => void;
}

export const SimulationConsoles: FC<SimulationConsolesProps> = ({ party, onChoose }) => {
    const { state, effects } = useSimulationConsolesStore(party);
    const { highlighted } = state;
    const { handleHighlight } = effects;

    return (
        <div className="simulation-two-column">
            <Window className="simulation-list-window">
                <Command aria-label="Consoles" onValueChange={onChoose} onHighlight={handleHighlight}>
                    {party.map((member) => (
                        <CommandItem key={member.path} value={member.name} quantity={member.hp}>
                            {member.name}
                        </CommandItem>
                    ))}
                </Command>
            </Window>
            {highlighted && (
                <Window className="simulation-party" aria-label="Selected console">
                    <CharacterCard
                        name={highlighted.name}
                        level={highlighted.level}
                        hp={highlighted.hp}
                        maxHp={highlighted.hp}
                        mp={highlighted.mp}
                        maxMp={highlighted.mp}
                        expPercent={highlighted.experience}
                        limitPercent={highlighted.limit}
                        portrait={highlighted.image}
                    />
                </Window>
            )}
        </div>
    );
};
