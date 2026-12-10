"use client";

import { useRef, type KeyboardEvent, type MouseEvent } from "react";
import type { ComponentStore } from "matrix-component-store";
import type { CollectionStats } from "@/lib/content/videogames/collection-stats";
import { commandOf } from "@/lib/simulation/navigation";
import type { SimulationCommand, SimulationSection } from "@/types/simulation/simulation";

export interface SimulationMenuStoreProps {
    section: SimulationSection;
    stats: CollectionStats;
    onCommand: (command: SimulationCommand) => void;
    onEnterContent: () => void;
}

interface SimulationMenuState {
    counterItems: Array<{ label: string; value: number }>;
}

interface SimulationMenuEffects {
    handleValueChange: (value: string | null) => void;
    handleClickCapture: (event: MouseEvent<HTMLDivElement>) => void;
    handleClick: () => void;
    handleKeyDownCapture: (event: KeyboardEvent<HTMLDivElement>) => void;
}

const isCurrentOption = (target: EventTarget): boolean =>
    target instanceof Element && target.closest('[role="option"]')?.getAttribute("aria-selected") === "true";

/**
 * The menu marks its current section as the selected option, and a selected option does not report a choice again, so
 * choosing the current section's command (which returns to the section's root) is caught here instead: a click is
 * noted on the way down, while the option is still the selected one, and acted on after the list has finished with it
 * (it moves the focus to the pressed option), a key is acted on on the way down. Every other command comes through
 * the list's own value change.
 */
export const useSimulationMenuStore = ({
    section,
    stats,
    onCommand,
    onEnterContent,
}: SimulationMenuStoreProps): ComponentStore<SimulationMenuState, SimulationMenuEffects> => {
    const pressedCurrent = useRef(false);

    const handleValueChange = (value: string | null) => {
        const command = commandOf(value);

        if (command !== undefined) {
            onCommand(command);
        }
    };

    const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
        pressedCurrent.current = isCurrentOption(event.target);
    };

    const handleClick = () => {
        if (pressedCurrent.current) {
            pressedCurrent.current = false;
            onCommand(section);
        }
    };

    const handleKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        if (event.key === "ArrowLeft") {
            event.preventDefault();
            onEnterContent();
        } else if ((event.key === "Enter" || event.key === " ") && isCurrentOption(event.target)) {
            onCommand(section);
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
        effects: { handleValueChange, handleClickCapture, handleClick, handleKeyDownCapture },
    };
};
