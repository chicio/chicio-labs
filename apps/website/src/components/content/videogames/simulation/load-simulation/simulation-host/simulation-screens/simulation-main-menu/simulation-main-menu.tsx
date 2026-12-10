import { FC } from "react";
import { CharacterCard, Command, CommandItem, Window } from "@bruceblay/materia-ui";
import type { PartyMember } from "@/types/simulation/simulation";
import { SimulationPlayTime } from "./simulation-play-time";

export interface SimulationMainMenuProps {
    party: PartyMember[];
    gil: number;
    onCommand: (value: string | null) => void;
}

export const SimulationMainMenu: FC<SimulationMainMenuProps> = ({ party, gil, onCommand }) => (
    <div className="simulation-main">
        <Window className="simulation-party" aria-label="Party">
            {party.map((member) => (
                <CharacterCard
                    key={member.path}
                    name={member.name}
                    level={member.level}
                    hp={member.hp}
                    maxHp={member.hp}
                    mp={member.mp}
                    maxMp={member.mp}
                    expPercent={member.experience}
                    limitPercent={member.limit}
                    portrait={member.image}
                />
            ))}
        </Window>
        <div className="simulation-main-side">
            <Window className="simulation-list-window">
                <Command aria-label="Main menu" onValueChange={onCommand}>
                    <CommandItem value="consoles">Consoles</CommandItem>
                    <CommandItem value="items">Items</CommandItem>
                    <CommandItem value="materia">Materia</CommandItem>
                    <CommandItem value="config">Config</CommandItem>
                    <CommandItem value="quit">Quit</CommandItem>
                </Command>
            </Window>
            <Window compact aria-label="Location">
                Videogames
            </Window>
            <SimulationPlayTime />
            <Window compact aria-label="Gil">
                <span className="mako-label">Gil</span> <span className="mako-num">{gil}</span>
            </Window>
        </div>
    </div>
);
