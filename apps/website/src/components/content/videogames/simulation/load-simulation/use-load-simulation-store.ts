"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { useMotionStore } from "matrix-design-system";
import type { ComponentStore } from "matrix-component-store";
import type { SimulationEntry } from "@/types/simulation/simulation";

export interface LoadSimulationProps {
    /** The path of a Game: the Simulation then opens on its Status screen instead of the Main menu. */
    gamePath?: string;
}

interface LoadSimulationState {
    open: boolean;
    entry: SimulationEntry;
    caption: string;
    motionEnabled: boolean;
}

interface LoadSimulationEffects {
    setContainerEl: (el: HTMLDivElement | null) => void;
    handleOpen: () => void;
    handleClosed: () => void;
}

const menuCaption = "Browse the collection as a Final Fantasy VII menu";
const gameCaption = "See this Game in a Final Fantasy VII menu";

export const useLoadSimulationStore = ({
    gamePath,
}: LoadSimulationProps): ComponentStore<LoadSimulationState, LoadSimulationEffects> => {
    const motionEnabled = useMotionStore();
    const [open, setOpen] = useState(false);
    const [containerEl, setContainerEl] = useState<HTMLDivElement | null>(null);

    const handleOpen = () => setOpen(true);

    const handleClosed = () => {
        flushSync(() => setOpen(false));
        containerEl?.getElementsByTagName("button")[0]?.focus();
    };

    return {
        state: {
            open,
            entry: gamePath ? { kind: "game", gamePath } : { kind: "main" },
            caption: gamePath ? gameCaption : menuCaption,
            motionEnabled,
        },
        effects: { setContainerEl, handleOpen, handleClosed },
    };
};
