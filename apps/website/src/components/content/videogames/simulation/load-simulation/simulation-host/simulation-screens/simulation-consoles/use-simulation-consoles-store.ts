"use client";

import { useState } from "react";
import type { ComponentStore } from "matrix-component-store";
import type { PartyMember } from "@/types/simulation/simulation";

interface SimulationConsolesState {
    highlighted: PartyMember | undefined;
}

interface SimulationConsolesEffects {
    handleHighlight: (value: string | null) => void;
}

export const useSimulationConsolesStore = (
    party: PartyMember[],
): ComponentStore<SimulationConsolesState, SimulationConsolesEffects> => {
    const [highlightedName, setHighlightedName] = useState<string | null>(null);
    const highlighted = party.find((member) => member.name === highlightedName) ?? party[0];

    const handleHighlight = (value: string | null) => setHighlightedName(value);

    return { state: { highlighted }, effects: { handleHighlight } };
};
