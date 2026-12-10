"use client";

import type { MouseEvent } from "react";
import type { EffectsStore } from "matrix-component-store";

interface SimulationLocationEffects {
    handleNavigate: (depth: number) => (event: MouseEvent<HTMLAnchorElement>) => void;
}

export const useSimulationLocationStore = (
    onNavigate: (depth: number) => void,
): EffectsStore<SimulationLocationEffects> => {
    const handleNavigate = (depth: number) => (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        onNavigate(depth);
    };

    return { effects: { handleNavigate } };
};
