"use client";

import { useState } from "react";
import type { ComponentStore } from "matrix-component-store";
import { itemsOf, shortFactsOf } from "@/lib/simulation/items";
import type { SimulationGame } from "@/types/simulation/simulation";

interface SimulationItemsState {
    items: SimulationGame[];
    facts: string;
}

interface SimulationItemsEffects {
    handleHighlight: (value: string | null) => void;
}

export const useSimulationItemsStore = (
    games: SimulationGame[],
    consoleName: string | undefined,
): ComponentStore<SimulationItemsState, SimulationItemsEffects> => {
    const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
    const items = itemsOf(games, consoleName);
    const highlighted = items.find((game) => game.path === highlightedPath) ?? items[0];

    const handleHighlight = (value: string | null) => setHighlightedPath(value);

    return {
        state: { items, facts: highlighted ? shortFactsOf(highlighted) : "No games here yet." },
        effects: { handleHighlight },
    };
};
