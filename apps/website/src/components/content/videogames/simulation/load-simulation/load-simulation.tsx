"use client";

import { FC } from "react";
import dynamic from "next/dynamic";
import { TerminalButton } from "@/components/features/design-system-next/terminal-button";
import { useLoadSimulationStore, type LoadSimulationProps } from "./use-load-simulation-store";

export type { LoadSimulationProps };

const SimulationHost = dynamic(() => import("./simulation-host").then((m) => m.SimulationHost), { ssr: false });

/**
 * The entry control of the Final Fantasy VII Simulation. Placed by `src/content/videogames/content.mdx` (opens on
 * the Main menu) and by the Final Fantasy VII Game page (opens on its Status screen). The Simulation itself, with
 * its third-party design system, is loaded only once the control is activated.
 */
export const LoadSimulation: FC<LoadSimulationProps> = (props) => {
    const { state, effects } = useLoadSimulationStore(props);
    const { open, entry } = state;
    const { setContainerEl, handleOpen, handleClosed } = effects;

    return (
        <div ref={setContainerEl} className="my-6">
            <TerminalButton label="Load simulation" onClick={handleOpen} ariaExpanded={open} />
            {open && <SimulationHost entry={entry} onClosed={handleClosed} />}
        </div>
    );
};
