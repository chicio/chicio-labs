import { FC } from "react";
import Image from "next/image";
import { Window } from "@bruceblay/materia-ui";
import type { SimulationGame } from "@/types/simulation/simulation";

export interface SimulationGameCoverProps {
    game: SimulationGame | undefined;
}

/**
 * The cover of the highlighted Game, beside a list of Games. The window wraps the picture at its own aspect ratio and
 * sits at the top of its column, so it leaves no empty band around a cover. The list already names the Game, so the
 * picture is decorative. Below 768 px the stylesheet hides it and the list takes the screen. A list with no Game has
 * no cover.
 */
export const SimulationGameCover: FC<SimulationGameCoverProps> = ({ game }) => {
    if (!game) {
        return null;
    }

    return (
        <Window className="simulation-game-cover-window">
            <Image
                className="simulation-game-cover"
                src={game.image}
                alt=""
                width={0}
                height={0}
                sizes="min(26vw, 35dvh)"
            />
        </Window>
    );
};
