"use client";

import { useState, type FocusEvent } from "react";
import type { ComponentStore } from "matrix-component-store";
import { finalFantasyGamesOf } from "@/lib/simulation/games";
import type { SimulationGame } from "@/types/simulation/simulation";
import { focusedOptionIndexOf } from "../focused-option-index";

interface SimulationMateriaState {
    items: SimulationGame[];
    highlighted: SimulationGame | undefined;
}

interface SimulationMateriaEffects {
    handleFocus: (event: FocusEvent<HTMLDivElement>) => void;
}

export const useSimulationMateriaStore = (
    games: SimulationGame[],
): ComponentStore<SimulationMateriaState, SimulationMateriaEffects> => {
    const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
    const items = finalFantasyGamesOf(games);
    const highlighted = items.find((game) => game.path === highlightedPath) ?? items[0];

    /** The cover follows the focus, however it moved: an arrow, the pointer, a Tab or the menu's left arrow. */
    const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
        const focused = items[focusedOptionIndexOf(event.target)];

        if (focused) {
            setHighlightedPath(focused.path);
        }
    };

    return {
        state: { items, highlighted },
        effects: { handleFocus },
    };
};
