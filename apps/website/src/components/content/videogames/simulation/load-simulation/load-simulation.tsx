"use client";

import { FC } from "react";
import dynamic from "next/dynamic";
import { Button, Cursor } from "matrix-design-system";
import { useLoadSimulationStore, type LoadSimulationProps } from "./use-load-simulation-store";

export type { LoadSimulationProps };

const SimulationHost = dynamic(() => import("./simulation-host").then((m) => m.SimulationHost), { ssr: false });

/**
 * The entry control of the Final Fantasy VII Simulation, a full-width Terminal Chrome panel that is one button.
 * Placed by `src/content/videogames/content.mdx` (opens on the Main menu) and by the Final Fantasy VII Game page
 * (opens on its Status screen). The Simulation itself, with its third-party design system, is loaded only once the
 * control is activated.
 */
export const LoadSimulation: FC<LoadSimulationProps> = (props) => {
    const { state, effects } = useLoadSimulationStore(props);
    const { open, entry, caption, motionEnabled } = state;
    const { setContainerEl, handleOpen, handleClosed } = effects;

    return (
        <div ref={setContainerEl} className="my-8">
            <Button
                className="w-full"
                aria-label={`Load simulation: ${caption}`}
                aria-expanded={open}
                onClick={handleOpen}
            >
                <span className="flex w-full flex-col gap-1">
                    <span className="text-accent font-mono text-lg text-shadow-sm">
                        {">"} load final_fantasy_vii
                        {motionEnabled ? <Cursor /> : <span>_</span>}
                    </span>
                    <span className="text-primary-text/60 font-mono text-xs">{caption}</span>
                </span>
            </Button>
            {open && <SimulationHost entry={entry} onClosed={handleClosed} />}
        </div>
    );
};
