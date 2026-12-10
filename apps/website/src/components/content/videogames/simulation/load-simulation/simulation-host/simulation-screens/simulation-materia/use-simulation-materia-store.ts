"use client";

import { useState } from "react";
import type { ComponentStore } from "matrix-component-store";
import { finalFantasyGamesOf } from "@/lib/simulation/items";
import type { SimulationGame } from "@/types/simulation/simulation";

interface SimulationMateriaState {
    items: SimulationGame[];
    highlighted: SimulationGame | undefined;
}

interface SimulationMateriaEffects {
    handleHighlight: (value: string | null) => void;
}

export const useSimulationMateriaStore = (
    games: SimulationGame[],
): ComponentStore<SimulationMateriaState, SimulationMateriaEffects> => {
    const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
    const items = finalFantasyGamesOf(games);
    const highlighted = items.find((game) => game.path === highlightedPath) ?? items[0];

    const handleHighlight = (value: string | null) => setHighlightedPath(value);

    return {
        state: { items, highlighted },
        effects: { handleHighlight },
    };
};
