"use client";

import { FC } from "react";
import { EntryTerminal } from "./entry-terminal";
import { useLoadSimulationStore, type LoadSimulationProps } from "./use-load-simulation-store";

export type { LoadSimulationProps };

/**
 * The entry of the Final Fantasy VII Simulation, a full-width Terminal Chrome panel that is a small terminal waiting
 * for its Enter: `> load videogames simulation` and `press enter to continue`. Placed by
 * `src/content/videogames/content.mdx` (opens on the Main menu) and by the Final Fantasy VII Game page (opens on its
 * Status screen). The Simulation itself, with its third-party design system, is loaded only once the visitor has
 * continued, and opens through the Threshold.
 */
export const LoadSimulation: FC<LoadSimulationProps> = (props) => {
    const { state, effects } = useLoadSimulationStore(props);
    const { entry, line, idle, soundActive, motionEnabled, commandId, hintId, entered, assets } = state;
    const { setContainerEl, handleKeyDown, handleStart, handleSoundYes, handleSoundNo, handleClosed } = effects;

    return (
        <div ref={setContainerEl} className="my-8">
            <EntryTerminal
                line={line}
                idle={idle}
                soundActive={soundActive}
                motionEnabled={motionEnabled}
                commandId={commandId}
                hintId={hintId}
                handleKeyDown={handleKeyDown}
                handleStart={handleStart}
                handleSoundYes={handleSoundYes}
                handleSoundNo={handleSoundNo}
            />
            {assets && (
                <assets.SimulationHost entry={entry} data={assets.data} entered={entered} onClosed={handleClosed} />
            )}
        </div>
    );
};
