"use client";

import { FC } from "react";
import { EntryTerminal } from "./entry-terminal";
import { useLoadSimulationStore, type LoadSimulationProps } from "./use-load-simulation-store";

export type { LoadSimulationProps };

/**
 * The entry of the Final Fantasy VII Simulation, a full-width Terminal Chrome panel that is a small terminal waiting
 * for an answer: `start simulation? [Y/n]`. Placed by `src/content/videogames/content.mdx` (opens on the Main menu)
 * and by the Final Fantasy VII Game page (opens on its Status screen). The Simulation itself, with its third-party
 * design system, is loaded only once the visitor has said yes, and opens through the Threshold.
 */
export const LoadSimulation: FC<LoadSimulationProps> = (props) => {
    const { state, effects } = useLoadSimulationStore(props);
    const { entry, caption, captionId, lines, startActive, soundActive, expanded, motionEnabled, assets } = state;
    const { setContainerEl, handleKeyDown, handleYes, handleNo, handleClosed } = effects;

    return (
        <div ref={setContainerEl} className="my-8">
            <EntryTerminal
                caption={caption}
                captionId={captionId}
                lines={lines}
                startActive={startActive}
                soundActive={soundActive}
                expanded={expanded}
                motionEnabled={motionEnabled}
                handleKeyDown={handleKeyDown}
                handleYes={handleYes}
                handleNo={handleNo}
            />
            {assets && <assets.SimulationHost entry={entry} data={assets.data} onClosed={handleClosed} />}
        </div>
    );
};
