"use client";

import { useState, type FocusEvent } from "react";
import type { ComponentStore } from "matrix-component-store";
import { gamesOf } from "@/lib/simulation/games";
import type { SimulationGame } from "@/types/simulation/simulation";
import { focusedOptionIndexOf } from "../focused-option-index";

interface SimulationGamesState {
    listedGames: SimulationGame[];
    highlighted: SimulationGame | undefined;
}

interface SimulationGamesEffects {
    handleFocus: (event: FocusEvent<HTMLDivElement>) => void;
}

export const useSimulationGamesStore = (
    games: SimulationGame[],
    consoleName: string | undefined,
): ComponentStore<SimulationGamesState, SimulationGamesEffects> => {
    const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
    const listedGames = gamesOf(games, consoleName);
    const highlighted = listedGames.find((game) => game.path === highlightedPath) ?? listedGames[0];

    /** The cover follows the focus, however it moved: an arrow, the pointer, a Tab or the menu's left arrow. */
    const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
        const focused = listedGames[focusedOptionIndexOf(event.target)];

        if (focused) {
            setHighlightedPath(focused.path);
        }
    };

    return {
        state: { listedGames, highlighted },
        effects: { handleFocus },
    };
};
