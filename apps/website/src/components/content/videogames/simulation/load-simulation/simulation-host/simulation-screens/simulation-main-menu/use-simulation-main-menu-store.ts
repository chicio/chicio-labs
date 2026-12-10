"use client";

import { useState, type KeyboardEvent } from "react";
import type { ComponentStore } from "matrix-component-store";
import type { CollectionStats } from "@/lib/content/videogames/collection-stats";

export interface SimulationMainMenuStoreProps {
    stats: CollectionStats;
    onCommand: (value: string | null) => void;
}

interface SimulationMainMenuState {
    counterItems: Array<{ label: string; value: number }>;
}

interface SimulationMainMenuEffects {
    setPartyEl: (el: HTMLDivElement | null) => void;
    setCommandEl: (el: HTMLDivElement | null) => void;
    handleCommand: (value: string | null) => void;
    handlePartyKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

const cursorTarget = '[role="option"][tabindex="0"]';

export const useSimulationMainMenuStore = ({
    stats,
    onCommand,
}: SimulationMainMenuStoreProps): ComponentStore<SimulationMainMenuState, SimulationMainMenuEffects> => {
    const [partyEl, setPartyEl] = useState<HTMLDivElement | null>(null);
    const [commandEl, setCommandEl] = useState<HTMLDivElement | null>(null);

    const handleCommand = (value: string | null) => {
        if (value === "consoles") {
            partyEl?.querySelector<HTMLElement>(cursorTarget)?.focus();
            return;
        }

        onCommand(value);
    };

    const handlePartyKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            commandEl?.querySelector<HTMLElement>(cursorTarget)?.focus();
        }
    };

    return {
        state: {
            counterItems: [
                { label: "Consoles", value: stats.consoles },
                { label: "Games", value: stats.games },
                { label: "Generations", value: stats.generations },
                { label: "Years", value: stats.years },
            ],
        },
        effects: { setPartyEl, setCommandEl, handleCommand, handlePartyKeyDown },
    };
};
