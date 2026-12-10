import { FC } from "react";
import { Command, CommandItem, Window } from "@bruceblay/materia-ui";
import { finalFantasyGamesOf } from "@/lib/simulation/items";
import type { SimulationGame } from "@/types/simulation/simulation";

export interface SimulationMateriaProps {
    games: SimulationGame[];
    onChoose: (value: string | null) => void;
}

const orbKinds = ["magic", "support", "command", "independent", "summon"] as const;

export const SimulationMateria: FC<SimulationMateriaProps> = ({ games, onChoose }) => (
    <div className="simulation-screen simulation-items">
        <Window compact aria-label="Description">
            The Final Fantasy games of the collection, one materia each.
        </Window>
        <Window className="simulation-list-window">
            <Command aria-label="Materia" columns={2} onValueChange={onChoose}>
                {finalFantasyGamesOf(games).map((game, index) => (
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
