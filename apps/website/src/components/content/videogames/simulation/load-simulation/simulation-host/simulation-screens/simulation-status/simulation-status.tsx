import { FC } from "react";
import { Command, CommandItem, StatTable, Window } from "@bruceblay/materia-ui";
import { statusRowsOf } from "@/lib/simulation/games";
import type { SimulationGame } from "@/types/simulation/simulation";

export interface SimulationStatusProps {
    game: SimulationGame | undefined;
    onOpenPage: (value: string | null) => void;
}

export const SimulationStatus: FC<SimulationStatusProps> = ({ game, onOpenPage }) => {
    if (!game) {
        return (
            <Window aria-label="Status">
                <span className="mako-muted">This game is not in the collection.</span>
            </Window>
        );
    }

    return (
        <div className="simulation-screen">
            <Window className="simulation-status-window" aria-label={`${game.title} status`}>
                <div className="simulation-status">
                    <div
                        role="img"
                        aria-label={`${game.title} cover`}
                        className="mako-portrait simulation-cover"
                        style={{ backgroundImage: `url("${game.image}")` }}
                    />
                    <div className="simulation-options">
                        <div className="mako-yellow">{game.title}</div>
                        <StatTable rows={statusRowsOf(game)} />
                    </div>
                </div>
            </Window>
            <Window className="simulation-list-window">
                <Command aria-label="Status commands" onValueChange={onOpenPage}>
                    <CommandItem value={game.path}>Open page</CommandItem>
                </Command>
            </Window>
        </div>
    );
};
