"use client";

import { useState, type FocusEvent } from "react";
import type { ComponentStore } from "matrix-component-store";
import { itemsOf } from "@/lib/simulation/items";
import type { SimulationGame } from "@/types/simulation/simulation";
import { focusedOptionIndexOf } from "../focused-option-index";

interface SimulationItemsState {
    items: SimulationGame[];
    highlighted: SimulationGame | undefined;
}

interface SimulationItemsEffects {
    handleHighlight: (value: string | null) => void;
    handleFocus: (event: FocusEvent<HTMLDivElement>) => void;
}

export const useSimulationItemsStore = (
    games: SimulationGame[],
    consoleName: string | undefined,
): ComponentStore<SimulationItemsState, SimulationItemsEffects> => {
    const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
    const items = itemsOf(games, consoleName);
    const highlighted = items.find((game) => game.path === highlightedPath) ?? items[0];

    const handleHighlight = (value: string | null) => setHighlightedPath(value);

    /** Focus moved by the pointer, a Tab or the menu's left arrow does not report a highlight, so the cover follows it here. */
    const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
        const focused = items[focusedOptionIndexOf(event.target)];

        if (focused) {
            setHighlightedPath(focused.path);
        }
    };

    return {
        state: { items, highlighted },
        effects: { handleHighlight, handleFocus },
    };
};
