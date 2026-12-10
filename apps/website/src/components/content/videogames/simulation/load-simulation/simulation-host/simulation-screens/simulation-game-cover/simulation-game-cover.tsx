import { FC } from "react";
import Image from "next/image";
import { Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";

export interface SimulationGameCoverProps {
    game: SimulationGame | undefined;
}

/**
 * The cover of the highlighted Game, beside a list of Games. The list already names the Game, so the picture is
 * decorative. Below 768 px the stylesheet hides it and the list takes the screen. A list with no Game has no cover.
 */
export const SimulationGameCover: FC<SimulationGameCoverProps> = ({ game }) => {
    if (!game) {
        return null;
    }

    return (
        <Window className="simulation-game-cover-window">
            <div className="simulation-game-cover">
                <Image src={game.image} alt="" fill sizes="40vw" />
            </div>
        </Window>
    );
};
